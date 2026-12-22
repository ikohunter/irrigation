import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logActivity } from "@/lib/rbac";

const MAX_EXCEL_SIZE = 15 * 1024 * 1024; // 15MB

function strVal(row: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const found = Object.keys(row).find(
      (rk) => rk.trim().toLowerCase() === k.toLowerCase()
    );
    if (found && row[found] !== undefined && row[found] !== null) {
      const val = String(row[found]).trim();
      if (val) return val;
    }
  }
  return "";
}

function numVal(row: Record<string, unknown>, keys: string[]): number | null {
  const s = strVal(row, keys);
  if (!s || s === "-") return null;
  const cleaned = s.replace(/,/g, "").trim();
  const n = Number(cleaned);
  return Number.isNaN(n) ? null : n;
}

function parseExcelDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  if (typeof val === "number") {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
    }
  }
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d;
}

function normalizePrimaryArea(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  // Contoh: "Lakop ( Div 2 )" -> "Lakop", "Divisi 2 (Kijung)" -> "Divisi 2"
  const beforeParen = clean.split("(")[0].trim();
  if (/^div(isi|\.)?\s*2$/i.test(beforeParen)) return "Divisi 2";
  if (/^kijung$/i.test(beforeParen)) return "Kijung";
  if (/^lakop$/i.test(beforeParen)) return "Lakop";
  return beforeParen;
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "File Excel wajib diunggah." }, { status: 400 });
    }
    if (file.size > MAX_EXCEL_SIZE) {
      return NextResponse.json({ error: "Ukuran file maksimal 15 MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Deteksi grafik asli Excel (xl/charts/chart*.xml) di dalam file .xlsx
    let chartsDetected = 0;
    try {
      const zip = await JSZip.loadAsync(buffer);
      chartsDetected = Object.keys(zip.files).filter((f) =>
        /^xl\/charts\/chart\d+\.xml$/i.test(f)
      ).length;
    } catch {
      chartsDetected = 0;
    }

    const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });

    const visualSheetNames = ["Summary", "Capability", "Kesiapan", "Inventarisasi"];
    const visualSheetsFound = workbook.SheetNames.filter((s) =>
      visualSheetNames.some((vs) => vs.toLowerCase() === s.trim().toLowerCase())
    );

    const summary = {
      sheetsFound: workbook.SheetNames,
      chartsDetected,
      visualSheetsFound,
      wilayahImported: 0,
      engineImported: 0,
      irrigatorImported: 0,
      pipaImported: 0,
      kalibrasiTangkiImported: 0,
      kalibrasiEngineImported: 0,
      perbaikanImported: 0,
      errors: [] as string[],
    };

    // Pastikan 3 wilayah utama tersedia
    for (const kode of ["Kijung", "Lakop", "Divisi 2"]) {
      const existing = await prisma.wilayah.findUnique({ where: { kode } });
      if (!existing) {
        await prisma.wilayah.create({
          data: { kode, nama: `Area ${kode}`, estate: "Estate PG 1" },
        });
      }
    }

    const allWilayah = await prisma.wilayah.findMany({ where: { deletedAt: null } });
    const defaultWilayah = allWilayah[0] ?? null;

    const resolveWilayahId = (rawArea: string): number | null => {
      const primary = normalizePrimaryArea(rawArea);
      if (!primary) return defaultWilayah?.id ?? null;
      const match = allWilayah.find(
        (w) =>
          w.kode.toLowerCase() === primary.toLowerCase() ||
          w.nama.toLowerCase().includes(primary.toLowerCase())
      );
      return match?.id ?? defaultWilayah?.id ?? null;
    };

    // 1. Sheet Wilayah (opsional)
    const wilayahSheet = workbook.SheetNames.find((s) =>
      s.toLowerCase().includes("wilayah")
    );
    if (wilayahSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[wilayahSheet]
      );
      for (const row of rows) {
        const kode = strVal(row, ["kode", "kode_wilayah", "kode wilayah"]);
        const nama = strVal(row, ["nama", "nama_wilayah", "wilayah"]);
        if (!kode || !nama) continue;
        await prisma.wilayah.upsert({
          where: { kode },
          update: {
            nama,
            estate: strVal(row, ["estate"]) || "Estate PG 1",
            luasHa: numVal(row, ["luas_ha", "luas", "luas ha"]),
            deletedAt: null,
          },
          create: {
            kode,
            nama,
            estate: strVal(row, ["estate"]) || "Estate PG 1",
            luasHa: numVal(row, ["luas_ha", "luas", "luas ha"]),
          },
        });
        summary.wilayahImported++;
      }
    }

    // 2. Sheet EngineIrigasi / Engine
    const engineSheet =
      workbook.SheetNames.find((s) => s.toLowerCase() === "engineirigasi") ||
      workbook.SheetNames.find(
        (s) =>
          s.toLowerCase().includes("engine") &&
          !s.toLowerCase().includes("checklist") &&
          !s.toLowerCase().includes("kalibrasi")
      );

    if (engineSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[engineSheet]
      );
      for (const row of rows) {
        const kodeUnit = strVal(row, [
          "Kode Engine",
          "kode_unit",
          "kode unit",
          "kode",
          "no_unit",
        ]).toUpperCase();
        const tipe = strVal(row, ["Tipe Engine", "tipe", "type", "model"]).toUpperCase();
        if (!kodeUnit || !tipe) continue;

        const rawArea = strVal(row, ["Area", "wilayah", "kode_wilayah", "lokasi"]);
        const wilayahId = resolveWilayahId(rawArea);
        if (!wilayahId) {
          summary.errors.push(`Engine ${kodeUnit}: wilayah tidak ditemukan.`);
          continue;
        }

        const merek = strVal(row, ["merek", "merk", "brand"]) || tipe;
        const tahunPerolehan = numVal(row, ["Tahun Perolehan", "tahun_perolehan", "tahun"]);
        const sumberAir = strVal(row, ["Sumber Air", "sumber_air"]) || "Reservoir";
        const kondisi = strVal(row, ["Kondisi Engine", "kondisi"]) || "Ready";
        const kalibrasi = strVal(row, ["Kalibrasi", "kalibrasi"]) || "Belum";
        const kapasitasTangki = numVal(row, [
          "Kapasitas Tanki",
          "Kapasitas Tangki",
          "kapasitas_tangki",
        ]);
        const grade = strVal(row, ["Grade", "grade"]) || "Good";
        const rpm = strVal(row, ["RPM", "rpm"]) || "Normal";
        const hm = strVal(row, ["HM", "hm"]) || "Normal";
        const thermalIndicator =
          strVal(row, ["Thermal indicator", "thermal_indicator"]) || "Normal";
        const ampereCharge = strVal(row, ["Ampere/Charge", "ampere_charge"]) || "Normal";
        const catatan = strVal(row, ["Keterangan", "catatan"]) || null;

        await prisma.engine.upsert({
          where: { kodeUnit },
          update: {
            merek,
            tipe,
            tahunPerolehan: tahunPerolehan ? Math.round(tahunPerolehan) : null,
            sumberAir,
            wilayahId,
            kondisi,
            statusKetersediaan: kondisi,
            kalibrasi: kalibrasi === "Sudah" ? "Sudah" : "Belum",
            ...(kapasitasTangki != null ? { kapasitasTangki } : {}),
            grade,
            rpm,
            hm,
            thermalIndicator,
            ampereCharge,
            catatan,
            deletedAt: null,
          },
          create: {
            kodeUnit,
            merek,
            tipe,
            tahunPerolehan: tahunPerolehan ? Math.round(tahunPerolehan) : null,
            sumberAir,
            wilayahId,
            kondisi,
            statusKetersediaan: kondisi,
            kalibrasi: kalibrasi === "Sudah" ? "Sudah" : "Belum",
            kapasitasTangki,
            grade,
            rpm,
            hm,
            thermalIndicator,
            ampereCharge,
            catatan,
          },
        });
        summary.engineImported++;
      }
    }

    // 3. Sheet IrigatorIrigasi / Irrigator
    const irrigatorSheet =
      workbook.SheetNames.find((s) => s.toLowerCase() === "irigatoririgasi") ||
      workbook.SheetNames.find(
        (s) =>
          (s.toLowerCase().includes("irigator") || s.toLowerCase().includes("irrigator")) &&
          !s.toLowerCase().includes("checklist")
      );

    if (irrigatorSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[irrigatorSheet]
      );
      for (const row of rows) {
        const kodeUnit = strVal(row, [
          "Kode Irigator",
          "Kode Irrigator",
          "kode_unit",
          "kode unit",
          "kode",
        ]).toUpperCase();
        if (!kodeUnit) continue;

        const tipe = strVal(row, ["Tipe Irigator", "Tipe Irrigator", "tipe", "type"]) || "ITI";
        const rawArea = strVal(row, ["Area", "wilayah", "kode_wilayah", "lokasi"]);
        const wilayahId = resolveWilayahId(rawArea);
        if (!wilayahId) {
          summary.errors.push(`Irrigator ${kodeUnit}: wilayah tidak ditemukan.`);
          continue;
        }

        const tahunPerolehan = numVal(row, ["Tahun Perolehan", "tahun_perolehan", "tahun"]);
        const kondisi =
          strVal(row, ["Kondisi Irigator", "Kondisi Irrigator", "kondisi"]) || "Ready";
        const panjangPe = strVal(row, ["Panjang PE", "panjang_pe"]) || null;
        const kecepatanMaksimal =
          strVal(row, ["Kecepatan Maksimal", "kecepatan_maksimal"]) || null;
        const grade = strVal(row, ["Grade", "grade"]) || "Good";
        const pressureGauge =
          strVal(row, ["Presure gauge", "Pressure gauge", "pressure_gauge"]) || "Normal";
        const speedController =
          strVal(row, ["Speed controller", "speed_controller"]) || "Normal";

        await prisma.irrigator.upsert({
          where: { kodeUnit },
          update: {
            namaUnit: strVal(row, ["nama_unit", "nama unit", "nama"]) || `${tipe} ${kodeUnit}`,
            tipe,
            tahunPerolehan: tahunPerolehan ? Math.round(tahunPerolehan) : null,
            panjangPe,
            kecepatanMaksimal,
            grade,
            pressureGauge,
            speedController,
            wilayahId,
            lokasiOperasional: rawArea || null,
            kondisi,
            statusPenggunaan: kondisi,
            deletedAt: null,
          },
          create: {
            kodeUnit,
            namaUnit: strVal(row, ["nama_unit", "nama unit", "nama"]) || `${tipe} ${kodeUnit}`,
            tipe,
            tahunPerolehan: tahunPerolehan ? Math.round(tahunPerolehan) : null,
            panjangPe,
            kecepatanMaksimal,
            grade,
            pressureGauge,
            speedController,
            wilayahId,
            lokasiOperasional: rawArea || null,
            kondisi,
            statusPenggunaan: kondisi,
          },
        });
        summary.irrigatorImported++;
      }
    }

    // 4. Sheet PipaIrigasi / Pipa
    const pipaSheet =
      workbook.SheetNames.find((s) => s.toLowerCase() === "pipairigasi") ||
      workbook.SheetNames.find((s) => s.toLowerCase().includes("pipa"));

    if (pipaSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        workbook.Sheets[pipaSheet]
      );
      for (const row of rows) {
        const rawArea = strVal(row, ["Area", "wilayah", "kode_wilayah", "lokasi"]);
        const jenisPipa = strVal(row, ["Jenis Pipa", "jenis_pipa", "jenis", "material"]);
        if (!jenisPipa || (!rawArea && !strVal(row, ["kode_pipa", "kode pipa"]))) continue;

        const wilayahId = resolveWilayahId(rawArea);
        if (!wilayahId) continue;

        const satuan =
          strVal(row, ["UoM", "satuan"]) ||
          (jenisPipa.toUpperCase().includes("PE ROL") ? "Meter" : "Btg");
        const good = Math.max(0, Math.round(numVal(row, ["Good", "good"]) ?? 0));
        const average = Math.max(0, Math.round(numVal(row, ["Average", "average"]) ?? 0));
        const poor = Math.max(0, Math.round(numVal(row, ["Poor", "poor"]) ?? 0));
        const reject = Math.max(0, Math.round(numVal(row, ["Reject", "reject"]) ?? 0));
        const hasBreakdown =
          row["Good"] !== undefined ||
          row["Average"] !== undefined ||
          row["Poor"] !== undefined ||
          row["Reject"] !== undefined;
        const stok = hasBreakdown
          ? good + average + poor + reject
          : Math.max(0, Math.round(numVal(row, ["Grand Total", "stok", "jumlah"]) ?? 0));

        // Cari record Pipa existing untuk (wilayahId, jenisPipa) agar tidak duplikat
        const existingPipa = await prisma.pipa.findFirst({
          where: { wilayahId, jenisPipa, deletedAt: null },
        });

        const areaTag = normalizePrimaryArea(rawArea)
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "");
        const jenisTag = jenisPipa
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 12);
        const kodePipa =
          existingPipa?.kodePipa ||
          strVal(row, ["kode_pipa", "kode pipa"]) ||
          `PIP-${areaTag}-${jenisTag}`;

        await prisma.pipa.upsert({
          where: { kodePipa },
          update: {
            jenisPipa,
            satuan,
            good: hasBreakdown ? good : existingPipa?.good ?? stok,
            average: hasBreakdown ? average : existingPipa?.average ?? 0,
            poor: hasBreakdown ? poor : existingPipa?.poor ?? 0,
            reject: hasBreakdown ? reject : existingPipa?.reject ?? 0,
            stok,
            wilayahId,
            deletedAt: null,
          },
          create: {
            kodePipa,
            jenisPipa,
            diameter: strVal(row, ["diameter", "ukuran"]) || "Standar",
            satuan,
            good: hasBreakdown ? good : stok,
            average: hasBreakdown ? average : 0,
            poor: hasBreakdown ? poor : 0,
            reject: hasBreakdown ? reject : 0,
            stok,
            wilayahId,
            kondisi: "Good",
          },
        });
        summary.pipaImported++;
      }
    }

    // 5. Sheet KalibrasiTangki
    const ktSheet = workbook.SheetNames.find(
      (s) => s.toLowerCase() === "kalibrasitangki"
    );
    if (ktSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[ktSheet]);
      for (const row of rows) {
        const kodeUnit = strVal(row, ["Kode Unit", "Kode Engine", "kode_unit"]).toUpperCase();
        if (!kodeUnit) continue;
        const p = numVal(row, ["Panjang Tangki", "panjang_tangki"]);
        const l = numVal(row, ["Lebar Tangki", "lebar_tangki"]);
        const t = numVal(row, ["Tinggi Tangki", "tinggi_tangki"]);
        if (!p || !l || !t || p <= 0 || l <= 0 || t <= 0) continue;

        const engine = await prisma.engine.findUnique({ where: { kodeUnit } });
        if (!engine) continue;

        const totalVolume = p * l * t;
        await prisma.kalibrasiTangki.upsert({
          where: { engineId: engine.id },
          update: {
            panjangTangki: p,
            lebarTangki: l,
            tinggiTangki: t,
            totalVolume,
            username: strVal(row, ["Username", "username"]) || user.username,
            tanggalUpdate: new Date(),
          },
          create: {
            engineId: engine.id,
            panjangTangki: p,
            lebarTangki: l,
            tinggiTangki: t,
            totalVolume,
            username: strVal(row, ["Username", "username"]) || user.username,
          },
        });
        await prisma.engine.update({
          where: { id: engine.id },
          data: { kapasitasTangki: totalVolume },
        });
        summary.kalibrasiTangkiImported++;
      }
    }

    // 6. Sheet KalibrasiEngine
    const keSheet = workbook.SheetNames.find(
      (s) => s.toLowerCase() === "kalibrasiengine"
    );
    if (keSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[keSheet]);
      for (const row of rows) {
        const kodeEng = strVal(row, ["Engine", "Kode Engine"]).toUpperCase();
        const tglRaw = row["Tanggal Kalibrasi"] ?? row["tanggal_kalibrasi"];
        const tanggalKalibrasi = parseExcelDate(tglRaw);
        if (!kodeEng || !tanggalKalibrasi) continue;

        const engine = await prisma.engine.findUnique({ where: { kodeUnit: kodeEng } });
        if (!engine) continue;

        const kodeIrr = strVal(row, ["Irigator", "Irrigator"]).toUpperCase();
        const irr = kodeIrr
          ? await prisma.irrigator.findUnique({ where: { kodeUnit: kodeIrr } })
          : null;
        const wilayahId = resolveWilayahId(strVal(row, ["Area"])) ?? engine.wilayahId;

        const dup = await prisma.kalibrasiEngine.findFirst({
          where: { engineId: engine.id, tanggalKalibrasi, deletedAt: null },
        });
        if (!dup) {
          await prisma.kalibrasiEngine.create({
            data: {
              tanggalKalibrasi,
              engineId: engine.id,
              wilayahId,
              irrigatorId: irr?.id ?? null,
              sumberAir: strVal(row, ["Sumber Air"]) || engine.sumberAir,
              lokasiSumberAir: strVal(row, ["Lokasi Sumber Air"]) || null,
              jumlahPipa: numVal(row, ["Jumlah Pipa (Btg)"])
                ? Math.round(numVal(row, ["Jumlah Pipa (Btg)"])!)
                : null,
              jarakEngIrigator: numVal(row, ["Jarak Eng-Irigator (m)"]),
              jarakIrigatorGun: numVal(row, ["Jarak Irigator-Gun (m)"]),
              putaranEngineRpm: numVal(row, ["Putaran Engine (RPM)"])
                ? Math.round(numVal(row, ["Putaran Engine (RPM)"])!)
                : null,
              tekananHoseBar: numVal(row, ["Tekanan Hose Drum (Bar)"]),
              ukuranNozzleInch: strVal(row, ["Ukuran Nozzle (Inch)"]) || null,
              flowMeter: strVal(row, ["FlowMeter"]) || null,
              awal1: numVal(row, ["Awal (1)"]),
              akhir1: numVal(row, ["Akhir (1)"]),
              waktu1: numVal(row, ["Waktu (Dtk) (1)"]),
              waktuTempuh1: numVal(row, ["Waktu Tempuh (dtk/M) (1)"]),
              awal2: numVal(row, ["Awal (2)"]),
              akhir2: numVal(row, ["Akhir (2)"]),
              waktu2: numVal(row, ["Waktu (Dtk) (2)"]),
              waktuTempuh2: numVal(row, ["Waktu Tempuh (dtk/M) (2)"]),
              awal3: numVal(row, ["Awal (3)"]),
              akhir3: numVal(row, ["Akhir (3)"]),
              waktu3: numVal(row, ["Waktu (Dtk) (3)"]),
              waktuTempuh3: numVal(row, ["Waktu Tempuh (dtk/M) (3)"]),
              solarPerJam: numVal(row, ["Solar /Jam (L)"]),
              rerataVolume: numVal(row, ["Rerata Volume (M3)"]),
              rerataWaktu: numVal(row, ["Rerata Waktu (Detik)"]),
              detikPerM3: numVal(row, ["Detik/M3"]),
              rerataWaktuTempuh: numVal(row, ["Rerata Waktu Tempuh (dtk/M)"]),
              debitAirM3Jam: numVal(row, ["Debit Air (m3/Jam)"]),
              kecepatanPeMJam: numVal(row, ["Kecepatan PE (m/jam)"]),
              tebalSiramMm: numVal(row, ["Tebal Siram (mm)"]),
              username: strVal(row, ["Username"]) || user.username,
            },
          });
          await prisma.engine.update({
            where: { id: engine.id },
            data: { kalibrasi: "Sudah" },
          });
          summary.kalibrasiEngineImported++;
        }
      }
    }

    // 7. Sheet DataPerbaikan
    const repSheet = workbook.SheetNames.find(
      (s) => s.toLowerCase() === "dataperbaikan"
    );
    if (repSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[repSheet]);
      for (const row of rows) {
        const tanggal = parseExcelDate(row["Tanggal Rusak"]);
        const aktivitas = strVal(row, ["Aktvitas", "Aktivitas"]);
        if (!tanggal || !aktivitas) continue;

        const kodeEng = strVal(row, ["Kode Engine"]).toUpperCase();
        const kodeIrr = strVal(row, ["Kode Irigator", "Kode Irrigator"]).toUpperCase();
        const eng = kodeEng
          ? await prisma.engine.findUnique({ where: { kodeUnit: kodeEng } })
          : null;
        const irr = kodeIrr
          ? await prisma.irrigator.findUnique({ where: { kodeUnit: kodeIrr } })
          : null;
        const wilayahId =
          resolveWilayahId(strVal(row, ["Area"])) ?? eng?.wilayahId ?? irr?.wilayahId ?? null;

        const dup = await prisma.maintenance.findFirst({
          where: {
            tanggal,
            jenisPerawatan: aktivitas,
            engineId: eng?.id ?? null,
            irrigatorId: irr?.id ?? null,
            deletedAt: null,
          },
        });
        if (!dup) {
          await prisma.maintenance.create({
            data: {
              tanggal,
              username: strVal(row, ["Username"]) || user.username,
              kategoriUnit: strVal(row, ["Unit"]) || (irr ? "Irrigator" : "Engine"),
              engineId: eng?.id ?? null,
              irrigatorId: irr?.id ?? null,
              wilayahId,
              jenisPerawatan: aktivitas,
              sparepart: strVal(row, ["Sparepart Digunakan"]) || null,
              tanggalPengerjaan: parseExcelDate(row["Tanggal Pengerjaan"]),
              downtime: strVal(row, ["Downtime?"]) || "Tidak",
              status: strVal(row, ["Status"]) || "Proses Perbaikan",
            },
          });
          summary.perbaikanImported++;
        }
      }
    }

    await logActivity({
      userId: user.id,
      action: "IMPORT",
      module: "Master Data Excel",
      details: `Impor ${file.name} (${chartsDetected} grafik): Engine(${summary.engineImported}), Irrigator(${summary.irrigatorImported}), Pipa(${summary.pipaImported}), KalTangki(${summary.kalibrasiTangkiImported}), KalEngine(${summary.kalibrasiEngineImported}), Perbaikan(${summary.perbaikanImported})`,
    });

    return NextResponse.json({ data: summary });
  } catch (err) {
    console.error("Import Excel error:", err);
    return NextResponse.json(
      { error: "Gagal memproses file Excel. Pastikan format sheet dan kolom sesuai." },
      { status: 500 }
    );
  }
}
