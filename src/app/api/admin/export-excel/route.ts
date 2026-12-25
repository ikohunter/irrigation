import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logActivity } from "@/lib/rbac";

const ENGINE_CHECKLIST_ITEMS = [
  "Accu",
  "Kabel Accu",
  "Kunci Kontak Baterai",
  "Kunci Kontak Starter",
  "Amper Meter",
  "Hour Meter",
  "Oil Pressure Meter",
  "RPM Meter",
  "Water Temperature Meter",
  "Dinamo Start",
  "Dinamo Charge",
  "V-Belt Alternator",
  "Kabel Instalasi",
  "Air Cleaner",
  "Coupling Assy",
  "Feed Pump",
  "Injeksi Pump",
  "Knalpot",
  "Oil Cooler",
  "Perpak Cylinder Head",
  "Perpak Oil Pan",
  "Chassis",
  "Ban",
  "Turbo Charger",
  "Tutup Oli",
  "Water Pump",
  "Joint Couple",
  "Pengukuran Volume Solar",
  "Pintu",
  "Tanki Solar",
  "Hose Radiator Atas",
  "Hose Radiator Bawah",
  "Kipas Radiator",
  "Tutup Radiator",
  "V-Belt Radiator",
  "Radiator",
  "Selang Nozel",
  "Stik Oli",
  "Filter Solar",
];

const IRRIGATOR_CHECKLIST_ITEMS = [
  "Turbin",
  "Bandul Pada Troli",
  'Fleksibel Hose 3"',
  "V-Belt Turbin",
  "Roda Trolley Gun",
  "Stoper/Putaran Gun",
  "Bearing Hose Drum",
  "Gandengan/Draw Bar",
  "Hose Drum",
  "Jack/Kaki Belakang",
  "Pressure Gauge",
  "Seal Hose Drum",
  "Hydrolik",
  "As Turbin",
  "Bearing Molen",
  "Gear Box/Transmisi",
  "Jack/Kaki Depan",
  "Mekanik Seal",
  "Pengatur Kecepatan (Gas)",
  "Pulley Turbin",
  "Rantai Besar",
  "Rantai Kecil",
  "Sproket Wheel",
  "Assembly Bearing",
  "Nozle Gun",
  "Ban Irrigator",
  'Fleksibel Hose 5"',
  "PE",
  "Helically",
];

function escXml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function xmlCell(
  addr: string,
  val: string | number | null | undefined,
  styleId?: number,
  formula?: string
): string {
  const sAttr = styleId !== undefined ? ` s="${styleId}"` : "";

  if (formula) {
    const fXml = escXml(formula);
    if (typeof val === "number" && Number.isFinite(val)) {
      return `<c r="${addr}"${sAttr}><f>${fXml}</f><v>${val}</v></c>`;
    }
    const strV = val == null ? "" : escXml(String(val));
    return `<c r="${addr}"${sAttr} t="str"><f>${fXml}</f>${strV ? `<v>${strV}</v>` : "<v/>"}</c>`;
  }

  if (val === null || val === undefined || val === "") {
    return styleId !== undefined ? `<c r="${addr}"${sAttr}/>` : "";
  }

  if (typeof val === "number" && Number.isFinite(val)) {
    return `<c r="${addr}"${sAttr}><v>${val}</v></c>`;
  }

  const str = String(val);
  const preserve = /^\s|\s$/.test(str) ? ' xml:space="preserve"' : "";
  return `<c r="${addr}"${sAttr} t="inlineStr"><is><t${preserve}>${escXml(str)}</t></is></c>`;
}

function replaceSheetRows(
  sheetXml: string,
  newRowsAfterHeader: string[],
  maxCol: string,
  lastRow: number,
  keepRow1 = true
): string {
  let headerRow = "";
  if (keepRow1) {
    const m = sheetXml.match(/<row r="1"[\s\S]*?<\/row>/);
    if (m) headerRow = m[0];
  }
  const allRows = [headerRow, ...newRowsAfterHeader].filter(Boolean).join("");
  const newSheetData = `<sheetData>${allRows}</sheetData>`;

  let out = sheetXml.includes("</sheetData>")
    ? sheetXml.replace(/<sheetData[\s\S]*?<\/sheetData>/, newSheetData)
    : sheetXml.replace(/<sheetData\s*\/>/, newSheetData);

  out = out.replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:${maxCol}${Math.max(1, lastRow)}"/>`);
  return out;
}

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  const isTemplate = new URL(req.url).searchParams.get("template") === "1";
  const templatePath = path.join(process.cwd(), "templates", "Master_Data_Irigasi_Template.xlsx");
  const templateBuf = await fs.readFile(templatePath);

  if (isTemplate) {
    return new NextResponse(new Uint8Array(templateBuf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Template_Master_Data_Irigasi_PG1.xlsx"`,
      },
    });
  }

  const zip = await JSZip.loadAsync(templateBuf);

  const [engines, irrigators, pipas, tangkiList, kalEngList, maintenanceList, inspeksiList] =
    await Promise.all([
      prisma.engine.findMany({
        where: { deletedAt: null },
        include: { wilayah: { select: { kode: true } } },
        orderBy: [{ wilayahId: "asc" }, { tipe: "asc" }, { kodeUnit: "asc" }],
      }),
      prisma.irrigator.findMany({
        where: { deletedAt: null },
        include: { wilayah: { select: { kode: true } } },
        orderBy: [{ tipe: "asc" }, { kodeUnit: "asc" }],
      }),
      prisma.pipa.findMany({
        where: { deletedAt: null },
        include: { wilayah: { select: { kode: true } } },
        orderBy: [{ wilayahId: "asc" }, { jenisPipa: "asc" }],
      }),
      prisma.kalibrasiTangki.findMany({
        include: {
          engine: {
            select: {
              id: true,
              tipe: true,
              kodeUnit: true,
              sumberAir: true,
              wilayah: { select: { kode: true } },
            },
          },
        },
        orderBy: { id: "asc" },
      }),
      prisma.kalibrasiEngine.findMany({
        where: { deletedAt: null },
        include: {
          engine: { select: { id: true, kodeUnit: true } },
          irrigator: { select: { kodeUnit: true } },
          wilayah: { select: { kode: true } },
        },
        orderBy: [{ tanggalKalibrasi: "desc" }, { id: "desc" }],
      }),
      prisma.maintenance.findMany({
        where: { deletedAt: null },
        include: {
          engine: { select: { kodeUnit: true } },
          irrigator: { select: { kodeUnit: true } },
          wilayah: { select: { kode: true } },
        },
        orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      }),
      prisma.inspeksi.findMany({
        where: { deletedAt: null },
        include: {
          wilayah: { select: { kode: true } },
          engine: { select: { kodeUnit: true } },
          irrigator: { select: { kodeUnit: true } },
          details: true,
        },
        orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      }),
    ]);

  const calibratedEngineIds = new Set(kalEngList.map((k) => k.engineId));
  const tangkiByEngineId = new Map(tangkiList.map((t) => [t.engineId, t]));

  // =========================================================
  // 1. Patch sheet5.xml (Help) — sumber SUMIFS & indeks FADA untuk grafik Summary/Kesiapan/Capability/Inventarisasi
  // =========================================================
  const helpXmlOrig = await zip.file("xl/worksheets/sheet5.xml")!.async("string");
  const maxHelpRow = Math.max(250, engines.length + 10, irrigators.length + 10);
  const bVals: Record<number, string> = { 3: "Ready", 4: "Perbaikan", 5: "Dipinjam", 6: "FADA" };
  const cVals: Record<number, string> = { 3: "Kijung", 4: "Lakop", 5: "Divisi 2", 6: "Pepaya" };
  const dVals: Record<number, string> = { 3: "B,X10", 4: "B,X1" };

  let cumEngFada = 0;
  let cumIrrFada = 0;
  const helpRows: string[] = [];
  for (let r = 1; r <= maxHelpRow; r++) {
    const cells: string[] = [xmlCell(`A${r}`, 1)];
    if (bVals[r]) cells.push(xmlCell(`B${r}`, bVals[r]));
    if (cVals[r]) cells.push(xmlCell(`C${r}`, cVals[r]));
    if (dVals[r]) cells.push(xmlCell(`D${r}`, dVals[r]));

    if (r >= 2 && r <= engines.length + 1) {
      const eng = engines[r - 2];
      if (eng?.kondisi === "FADA") cumEngFada++;
      const fFormula =
        r === 2
          ? `IF(EngineIrigasi!F2="FADA",1,0)`
          : `IF(EngineIrigasi!F${r}="FADA",F${r - 1}+1,F${r - 1})`;
      cells.push(xmlCell(`F${r}`, cumEngFada, undefined, fFormula));
    }
    if (r >= 2 && r <= irrigators.length + 1) {
      const irr = irrigators[r - 2];
      if (irr?.kondisi === "FADA") cumIrrFada++;
      const gFormula =
        r === 2
          ? `IF(IrigatorIrigasi!E2="FADA",1,0)`
          : `IF(IrigatorIrigasi!E${r}="FADA",G${r - 1}+1,G${r - 1})`;
      cells.push(xmlCell(`G${r}`, cumIrrFada, undefined, gFormula));
    }
    helpRows.push(`<row r="${r}" spans="1:7">${cells.filter(Boolean).join("")}</row>`);
  }
  const helpXmlNew = replaceSheetRows(helpXmlOrig, helpRows, "G", maxHelpRow, false);
  zip.file("xl/worksheets/sheet5.xml", helpXmlNew);

  // =========================================================
  // 2. Patch sheet6.xml (EngineIrigasi)
  // =========================================================
  let engXml = await zip.file("xl/worksheets/sheet6.xml")!.async("string");
  const engRows: string[] = engines.map((e, idx) => {
    const r = idx + 2;
    const isKal = calibratedEngineIds.has(e.id) || e.kalibrasi === "Sudah" ? "Sudah" : "Belum";
    const tRec = tangkiByEngineId.get(e.id);
    const kapVal = tRec
      ? Number(tRec.totalVolume)
      : e.kapasitasTangki
      ? Number(e.kapasitasTangki)
      : "";
    const cells = [
      xmlCell(`A${r}`, e.tipe, 5),
      xmlCell(`B${r}`, e.kodeUnit, 4),
      xmlCell(`C${r}`, e.tahunPerolehan ?? "", 5),
      xmlCell(`D${r}`, e.sumberAir || "", 4),
      xmlCell(`E${r}`, e.wilayah?.kode || "", 4),
      xmlCell(`F${r}`, e.kondisi, 6),
      xmlCell(
        `G${r}`,
        isKal,
        6,
        `IF(COUNTIF(KalibrasiEngine!$B:$B,B${r})>0,"Sudah","Belum")`
      ),
      xmlCell(
        `H${r}`,
        kapVal,
        7,
        `IFERROR(INDEX(KalibrasiTangki!$H:$H,MATCH(B${r},KalibrasiTangki!$B:$B,0)),"")`
      ),
      xmlCell(`I${r}`, e.grade || "Good", 6),
      xmlCell(`J${r}`, e.rpm || "Normal", 5),
      xmlCell(`K${r}`, e.hm || "Normal", 5),
      xmlCell(`L${r}`, e.thermalIndicator || "Normal", 5),
      xmlCell(`M${r}`, e.ampereCharge || "Normal", 5),
      xmlCell(`N${r}`, e.catatan || "", 6),
    ];
    return `<row r="${r}" spans="1:14" ht="20.1" customHeight="1">${cells.join("")}</row>`;
  });
  const engLast = Math.max(2, engines.length + 1);
  engXml = replaceSheetRows(engXml, engRows, "N", engLast, true);
  engXml = engXml
    .replace(/<autoFilter[\s\S]*?<\/autoFilter>/, `<autoFilter ref="A1:N${engLast}"/>`)
    .replace(/<sortState[\s\S]*?<\/sortState>/, "")
    .replace(/sqref="F2:F107"/g, `sqref="F2:F${engLast}"`)
    .replace(/sqref="G2:G107"/g, `sqref="G2:G${engLast}"`)
    .replace(/sqref="I2:I107"/g, `sqref="I2:I${engLast}"`)
    .replace(/sqref="J2:N107"/g, `sqref="J2:N${engLast}"`)
    .replace(/<xm:sqref>F2:F107<\/xm:sqref>/g, `<xm:sqref>F2:F${engLast}</xm:sqref>`)
    .replace(/<xm:sqref>E2:E107<\/xm:sqref>/g, `<xm:sqref>E2:E${engLast}</xm:sqref>`);
  zip.file("xl/worksheets/sheet6.xml", engXml);

  // =========================================================
  // 3. Patch sheet8.xml (IrigatorIrigasi)
  // =========================================================
  let irrXml = await zip.file("xl/worksheets/sheet8.xml")!.async("string");
  const irrRows: string[] = irrigators.map((ir, idx) => {
    const r = idx + 2;
    const peNum =
      ir.panjangPe && ir.panjangPe.trim() !== "-" && !Number.isNaN(Number(ir.panjangPe))
        ? Number(ir.panjangPe)
        : ir.panjangPe || "";
    const kecNum =
      ir.kecepatanMaksimal && !Number.isNaN(Number(ir.kecepatanMaksimal))
        ? Number(ir.kecepatanMaksimal)
        : ir.kecepatanMaksimal || "";
    const cells = [
      xmlCell(`A${r}`, ir.tipe, 5),
      xmlCell(`B${r}`, ir.kodeUnit, 4),
      xmlCell(`C${r}`, ir.tahunPerolehan ?? "", 5),
      xmlCell(`D${r}`, ir.wilayah?.kode || "", 4),
      xmlCell(`E${r}`, ir.kondisi, 6),
      xmlCell(`F${r}`, peNum, 7),
      xmlCell(`G${r}`, kecNum, 7),
      xmlCell(`H${r}`, ir.grade || "Good", 6),
      xmlCell(`I${r}`, ir.pressureGauge || "Normal", 5),
      xmlCell(`J${r}`, ir.speedController || "Normal", 5),
    ];
    return `<row r="${r}" spans="1:10" ht="20.1" customHeight="1">${cells.join("")}</row>`;
  });
  const irrLast = Math.max(2, irrigators.length + 1);
  irrXml = replaceSheetRows(irrXml, irrRows, "J", irrLast, true);
  irrXml = irrXml
    .replace(/<autoFilter[\s\S]*?<\/autoFilter>/, `<autoFilter ref="A1:J${irrLast}"/>`)
    .replace(/sqref="E2:E93"/g, `sqref="E2:E${irrLast}"`)
    .replace(/sqref="H2:H93"/g, `sqref="H2:H${irrLast}"`)
    .replace(/sqref="I2:J93"/g, `sqref="I2:J${irrLast}"`)
    .replace(/<xm:sqref>E2:E93<\/xm:sqref>/g, `<xm:sqref>E2:E${irrLast}</xm:sqref>`);
  zip.file("xl/worksheets/sheet8.xml", irrXml);

  // =========================================================
  // 4. Patch sheet9.xml (PipaIrigasi) — update D2:G10 agar rumus Summary & grafik Inventarisasi tetap terhubung
  // =========================================================
  let pipaXml = await zip.file("xl/worksheets/sheet9.xml")!.async("string");
  const canonicalPipa: Array<[number, string, string]> = [
    [2, "Lakop", "Galvanis"],
    [3, "Lakop", "HDPE"],
    [4, "Lakop", "PE ROL EX IRRIGATOR"],
    [5, "Kijung", "Galvanis"],
    [6, "Kijung", "HDPE"],
    [7, "Kijung", "PE ROL EX IRRIGATOR"],
    [8, "Divisi 2", "Galvanis"],
    [9, "Divisi 2", "HDPE"],
    [10, "Divisi 2", "PE ROL EX IRRIGATOR"],
  ];

  const replacePipaNumCell = (xml: string, addr: string, val: number) => {
    const re = new RegExp(`<c r="${addr}"([^/>]*)(?:\\/>|>[\\s\\S]*?<\\/c>)`);
    return xml.replace(re, (_m, attrs) => {
      const cleanAttrs = String(attrs).replace(/\s+t="[^"]*"/g, "");
      return val > 0 ? `<c r="${addr}"${cleanAttrs}><v>${val}</v></c>` : `<c r="${addr}"${cleanAttrs}/>`;
    });
  };

  for (const [r, areaKode, jenis] of canonicalPipa) {
    const matching = pipas.filter(
      (p) =>
        (p.wilayah?.kode || "").toLowerCase() === areaKode.toLowerCase() &&
        p.jenisPipa.toLowerCase() === jenis.toLowerCase()
    );
    const good = matching.reduce((s, p) => s + (p.good || 0), 0);
    const avg = matching.reduce((s, p) => s + (p.average || 0), 0);
    const poor = matching.reduce((s, p) => s + (p.poor || 0), 0);
    const rej = matching.reduce((s, p) => s + (p.reject || 0), 0);

    pipaXml = replacePipaNumCell(pipaXml, `D${r}`, good);
    pipaXml = replacePipaNumCell(pipaXml, `E${r}`, avg);
    pipaXml = replacePipaNumCell(pipaXml, `F${r}`, poor);
    pipaXml = replacePipaNumCell(pipaXml, `G${r}`, rej);
  }
  zip.file("xl/worksheets/sheet9.xml", pipaXml);

  // =========================================================
  // 5. Patch sheet10.xml (KalibrasiTangki)
  // =========================================================
  let ktXml = await zip.file("xl/worksheets/sheet10.xml")!.async("string");
  // Gabungkan semua engine (agar urutan & daftar lengkap seperti sheet KalibrasiTangki asli)
  const ktSource =
    tangkiList.length >= engines.length
      ? tangkiList.map((t) => ({
          tipe: t.engine?.tipe || "",
          kodeUnit: t.engine?.kodeUnit || "",
          area: t.engine?.wilayah?.kode || "",
          sumberAir: t.engine?.sumberAir || "",
          p: Number(t.panjangTangki) || 0,
          l: Number(t.lebarTangki) || 0,
          t: Number(t.tinggiTangki) || 0,
          vol: Number(t.totalVolume) || 0,
          tgl: t.tanggalUpdate ? t.tanggalUpdate.toISOString().slice(0, 10) : "",
          user: t.username || "",
        }))
      : engines.map((e) => {
          const rec = tangkiByEngineId.get(e.id);
          return {
            tipe: e.tipe,
            kodeUnit: e.kodeUnit,
            area: e.wilayah?.kode || "",
            sumberAir: e.sumberAir || "",
            p: rec ? Number(rec.panjangTangki) : 0,
            l: rec ? Number(rec.lebarTangki) : 0,
            t: rec ? Number(rec.tinggiTangki) : 0,
            vol: rec ? Number(rec.totalVolume) : 0,
            tgl: rec?.tanggalUpdate ? rec.tanggalUpdate.toISOString().slice(0, 10) : "",
            user: rec?.username || "",
          };
        });

  const ktRows = ktSource.map((item, idx) => {
    const r = idx + 2;
    const volVal = item.p * item.l * item.t > 0 ? item.p * item.l * item.t : item.vol > 0 ? item.vol : "";
    const cells = [
      xmlCell(`A${r}`, item.tipe, 5),
      xmlCell(`B${r}`, item.kodeUnit, 6),
      xmlCell(
        `C${r}`,
        item.area,
        6,
        `IFERROR(INDEX(EngineIrigasi!$E:$E,MATCH(B${r},EngineIrigasi!$B:$B,0)),"")`
      ),
      xmlCell(`D${r}`, item.sumberAir, 6),
      xmlCell(`E${r}`, item.p > 0 ? item.p : "", 7),
      xmlCell(`F${r}`, item.l > 0 ? item.l : "", 7),
      xmlCell(`G${r}`, item.t > 0 ? item.t : "", 7),
      xmlCell(
        `H${r}`,
        volVal,
        7,
        `IFERROR(IF(E${r}*F${r}*G${r}=0,"",E${r}*F${r}*G${r}),"")`
      ),
      xmlCell(`I${r}`, item.tgl, 4),
      xmlCell(`J${r}`, item.user, 4),
    ];
    return `<row r="${r}" spans="1:10" ht="20.1" customHeight="1">${cells.join("")}</row>`;
  });
  const ktLast = Math.max(2, ktSource.length + 1);
  ktXml = replaceSheetRows(ktXml, ktRows, "J", ktLast, true);
  ktXml = ktXml.replace(/<autoFilter[\s\S]*?<\/autoFilter>/, `<autoFilter ref="A1:J${ktLast}"/>`);
  zip.file("xl/worksheets/sheet10.xml", ktXml);

  // =========================================================
  // 6. Patch sheet11.xml (KalibrasiEngine)
  // =========================================================
  let keXml = await zip.file("xl/worksheets/sheet11.xml")!.async("string");
  const keRows = kalEngList.map((k, idx) => {
    const r = idx + 2;
    const cells = [
      xmlCell(`A${r}`, k.tanggalKalibrasi.toISOString().slice(0, 10), 9),
      xmlCell(`B${r}`, k.engine?.kodeUnit || "", 10),
      xmlCell(`C${r}`, k.wilayah?.kode || "", 10),
      xmlCell(`D${r}`, k.irrigator?.kodeUnit || "", 8),
      xmlCell(`E${r}`, k.sumberAir || "", 11),
      xmlCell(`F${r}`, k.lokasiSumberAir || "", 11),
      xmlCell(`G${r}`, k.jumlahPipa ?? "", 10),
      xmlCell(`H${r}`, k.jarakEngIrigator ? Number(k.jarakEngIrigator) : "", 11),
      xmlCell(`I${r}`, k.jarakIrigatorGun ? Number(k.jarakIrigatorGun) : "", 11),
      xmlCell(`J${r}`, k.putaranEngineRpm ?? "", 11),
      xmlCell(`K${r}`, k.tekananHoseBar ? Number(k.tekananHoseBar) : "", 11),
      xmlCell(`L${r}`, k.ukuranNozzleInch || "", 11),
      xmlCell(`M${r}`, k.flowMeter || "", 11),
      xmlCell(`N${r}`, k.awal1 != null ? Number(k.awal1) : "", 42),
      xmlCell(`O${r}`, k.akhir1 != null ? Number(k.akhir1) : "", 42),
      xmlCell(`P${r}`, k.waktu1 != null ? Number(k.waktu1) : "", 42),
      xmlCell(`Q${r}`, k.waktuTempuh1 != null ? Number(k.waktuTempuh1) : "", 42),
      xmlCell(`R${r}`, k.awal2 != null ? Number(k.awal2) : "", 42),
      xmlCell(`S${r}`, k.akhir2 != null ? Number(k.akhir2) : "", 42),
      xmlCell(`T${r}`, k.waktu2 != null ? Number(k.waktu2) : "", 42),
      xmlCell(`U${r}`, k.waktuTempuh2 != null ? Number(k.waktuTempuh2) : "", 42),
      xmlCell(`V${r}`, k.awal3 != null ? Number(k.awal3) : "", 42),
      xmlCell(`W${r}`, k.akhir3 != null ? Number(k.akhir3) : "", 42),
      xmlCell(`X${r}`, k.waktu3 != null ? Number(k.waktu3) : "", 42),
      xmlCell(`Y${r}`, k.waktuTempuh3 != null ? Number(k.waktuTempuh3) : "", 42),
      xmlCell(`Z${r}`, k.solarPerJam != null ? Number(k.solarPerJam) : "", 11),
      xmlCell(
        `AA${r}`,
        k.rerataVolume != null ? Number(k.rerataVolume) : "",
        111,
        `IFERROR(AVERAGE(O${r}-N${r},S${r}-R${r},W${r}-V${r}),"")`
      ),
      xmlCell(
        `AB${r}`,
        k.rerataWaktu != null ? Number(k.rerataWaktu) : "",
        111,
        `IFERROR(AVERAGE(P${r},T${r},X${r}),"")`
      ),
      xmlCell(
        `AC${r}`,
        k.detikPerM3 != null ? Number(k.detikPerM3) : "",
        105,
        `IFERROR(AB${r}/AA${r},"")`
      ),
      xmlCell(
        `AD${r}`,
        k.rerataWaktuTempuh != null ? Number(k.rerataWaktuTempuh) : "",
        108,
        `IFERROR(AVERAGE(Q${r},U${r},Y${r}),"")`
      ),
      xmlCell(
        `AE${r}`,
        k.debitAirM3Jam != null ? Number(k.debitAirM3Jam) : "",
        39,
        `IFERROR((AA${r}/AB${r})*3600,"")`
      ),
      xmlCell(
        `AF${r}`,
        k.kecepatanPeMJam != null ? Number(k.kecepatanPeMJam) : "",
        105,
        `IFERROR(3600/AD${r},"")`
      ),
      xmlCell(
        `AG${r}`,
        k.tebalSiramMm != null ? Number(k.tebalSiramMm) : "",
        105,
        `IFERROR((AE${r}*1000)/(AF${r}*IF(I${r}>0,I${r}*2,60)),"")`
      ),
      xmlCell(`AH${r}`, k.updatedAt.toISOString().slice(0, 10), 38),
      xmlCell(`AI${r}`, k.username || "", 38),
    ];
    return `<row r="${r}" spans="1:35" ht="20.1" customHeight="1">${cells.join("")}</row>`;
  });
  const keLast = Math.max(2, kalEngList.length + 1);
  keXml = replaceSheetRows(keXml, keRows, "AI", keLast, true);
  keXml = keXml.replace(/<autoFilter[^>]*\/>/, `<autoFilter ref="A1:AI${keLast}"/>`);
  zip.file("xl/worksheets/sheet11.xml", keXml);

  // =========================================================
  // 7. Patch sheet7.xml (ChecklistEngine) & sheet12.xml (ChecklistIrigator)
  // =========================================================
  const engInspeksi = inspeksiList.filter((i) => i.kategori === "Engine");
  let ceXml = await zip.file("xl/worksheets/sheet7.xml")!.async("string");
  const ceRows = engInspeksi.map((ins, idx) => {
    const r = idx + 2;
    const detailMap = new Map(ins.details.map((d) => [d.itemPeriksa.toLowerCase(), d.status]));
    const baseCells = [
      xmlCell(`A${r}`, ins.tanggal.toISOString().slice(0, 10), 4),
      xmlCell(`B${r}`, ins.inspectorName, 4),
      xmlCell(`C${r}`, ins.approvalStatus || "Pending", 4),
      xmlCell(`D${r}`, ins.approvedAt ? ins.approvedAt.toISOString().slice(0, 10) : "", 4),
      xmlCell(`E${r}`, ins.engine?.kodeUnit || "", 4),
      xmlCell(`F${r}`, ins.wilayah?.kode || "", 4),
      xmlCell(`G${r}`, ins.catatanKerusakan || "", 4),
    ];
    ENGINE_CHECKLIST_ITEMS.forEach((item, ci) => {
      const col = XLSX.utils.encode_col(7 + ci);
      baseCells.push(xmlCell(`${col}${r}`, detailMap.get(item.toLowerCase()) || "", 4));
    });
    return `<row r="${r}" spans="1:46" ht="20.1" customHeight="1">${baseCells.join("")}</row>`;
  });
  ceXml = replaceSheetRows(ceXml, ceRows, "AT", Math.max(2, engInspeksi.length + 1), true);
  zip.file("xl/worksheets/sheet7.xml", ceXml);

  const irrInspeksi = inspeksiList.filter((i) => i.kategori === "Irrigator");
  let ciXml = await zip.file("xl/worksheets/sheet12.xml")!.async("string");
  const ciRows = irrInspeksi.map((ins, idx) => {
    const r = idx + 2;
    const detailMap = new Map(ins.details.map((d) => [d.itemPeriksa.toLowerCase(), d.status]));
    const baseCells = [
      xmlCell(`A${r}`, ins.tanggal.toISOString().slice(0, 10), 4),
      xmlCell(`B${r}`, ins.inspectorName, 4),
      xmlCell(`C${r}`, ins.approvalStatus || "Pending", 4),
      xmlCell(`D${r}`, ins.approvedAt ? ins.approvedAt.toISOString().slice(0, 10) : "", 4),
      xmlCell(`E${r}`, ins.irrigator?.kodeUnit || "", 4),
      xmlCell(`F${r}`, ins.wilayah?.kode || "", 4),
    ];
    IRRIGATOR_CHECKLIST_ITEMS.forEach((item, ci) => {
      const col = XLSX.utils.encode_col(6 + ci);
      baseCells.push(xmlCell(`${col}${r}`, detailMap.get(item.toLowerCase()) || "", 4));
    });
    return `<row r="${r}" spans="1:35" ht="20.1" customHeight="1">${baseCells.join("")}</row>`;
  });
  ciXml = replaceSheetRows(ciXml, ciRows, "AI", Math.max(2, irrInspeksi.length + 1), true);
  zip.file("xl/worksheets/sheet12.xml", ciXml);

  // =========================================================
  // 8. Patch sheet13.xml (DataPerbaikan)
  // =========================================================
  let repXml = await zip.file("xl/worksheets/sheet13.xml")!.async("string");
  const repRows = maintenanceList.map((m, idx) => {
    const r = idx + 2;
    const cells = [
      xmlCell(`A${r}`, m.tanggal.toISOString().slice(0, 10), 4),
      xmlCell(`B${r}`, m.username || "", 4),
      xmlCell(`C${r}`, m.kategoriUnit, 4),
      xmlCell(`D${r}`, m.engine?.kodeUnit || "", 4),
      xmlCell(`E${r}`, m.irrigator?.kodeUnit || "", 4),
      xmlCell(`F${r}`, m.wilayah?.kode || "", 4),
      xmlCell(`G${r}`, m.jenisPerawatan, 4),
      xmlCell(`H${r}`, m.sparepart || "", 4),
      xmlCell(
        `I${r}`,
        m.tanggalPengerjaan ? m.tanggalPengerjaan.toISOString().slice(0, 10) : "",
        4
      ),
      xmlCell(`J${r}`, m.downtime || "Tidak", 4),
      xmlCell(`K${r}`, m.status, 4),
    ];
    return `<row r="${r}" spans="1:11" ht="20.1" customHeight="1">${cells.join("")}</row>`;
  });
  repXml = replaceSheetRows(repXml, repRows, "K", Math.max(2, maintenanceList.length + 1), true);
  zip.file("xl/worksheets/sheet13.xml", repXml);

  // =========================================================
  // 9. Force full calculation on open & remove stale calcChain.xml
  //    (Seluruh grafik di Summary, Capability, Kesiapan, & Inventarisasi tetap utuh 100%)
  // =========================================================
  let wbXml = await zip.file("xl/workbook.xml")!.async("string");
  wbXml = wbXml
    .replace(/<calcPr[^>]*\/>/, '<calcPr calcId="191028" fullCalcOnLoad="1"/>')
    .replace(/EngineIrigasi!\$A\$1:\$Q\$107/g, `EngineIrigasi!$A$1:$N$${engLast}`)
    .replace(/IrigatorIrigasi!\$A\$1:\$J\$93/g, `IrigatorIrigasi!$A$1:$J$${irrLast}`)
    .replace(/KalibrasiTangki!\$A\$1:\$J\$107/g, `KalibrasiTangki!$A$1:$J$${ktLast}`)
    .replace(/KalibrasiEngine!\$A\$1:\$AI\$114/g, `KalibrasiEngine!$A$1:$AI$${keLast}`);
  zip.file("xl/workbook.xml", wbXml);

  if (zip.file("xl/calcChain.xml")) {
    zip.remove("xl/calcChain.xml");
    const relsFile = zip.file("xl/_rels/workbook.xml.rels");
    if (relsFile) {
      const relsXml = await relsFile.async("string");
      zip.file(
        "xl/_rels/workbook.xml.rels",
        relsXml.replace(/<Relationship[^>]*Target="calcChain\.xml"[^>]*\/>/g, "")
      );
    }
    const ctFile = zip.file("[Content_Types].xml");
    if (ctFile) {
      const ctXml = await ctFile.async("string");
      zip.file(
        "[Content_Types].xml",
        ctXml.replace(/<Override[^>]*PartName="\/xl\/calcChain\.xml"[^>]*\/>/g, "")
      );
    }
  }

  const outBuf = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  await logActivity({
    userId: user.id,
    action: "EXPORT",
    module: "Master Data Excel",
    entityId: 1,
    details: "Mengekspor Master Data Irigasi (.xlsx) lengkap dengan grafik & rumus",
  });

  return new NextResponse(new Uint8Array(outBuf), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Master_Data_Irigasi_PG1.xlsx"`,
    },
  });
}
