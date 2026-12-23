import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const AREAS = ["Kijung", "Lakop", "Divisi 2"] as const;
const ENGINE_STATUSES = ["Ready", "Perbaikan", "Dipinjam", "FADA"] as const;
const ENGINE_TIPES = ["DEC", "DED", "DEM", "IBN", "SPC", "SPM", "SPE"] as const;
const GRADES = ["Good", "Average", "Poor"] as const;

export async function GET() {
  const [
    engines,
    irrigators,
    pipas,
    totalSerahTerima,
    totalMovingPipa,
    serahTerimaWilayahRows,
    recentLogs,
  ] = await Promise.all([
      prisma.engine.findMany({
        where: { deletedAt: null },
        include: { wilayah: { select: { kode: true, nama: true } } },
        orderBy: { kodeUnit: "asc" },
      }),
      prisma.irrigator.findMany({
        where: { deletedAt: null },
        include: { wilayah: { select: { kode: true, nama: true } } },
        orderBy: { kodeUnit: "asc" },
      }),
      prisma.pipa.findMany({
        where: { deletedAt: null },
        include: { wilayah: { select: { kode: true, nama: true } } },
        orderBy: [{ jenisPipa: "asc" }, { wilayahId: "asc" }],
      }),
      prisma.serahTerima.count({ where: { deletedAt: null } }),
      prisma.movingPipa.count({ where: { deletedAt: null } }),
      prisma.serahTerimaWilayah.findMany({
        where: { deletedAt: null },
        include: {
          wilayah: { select: { kode: true } },
          details: { select: { kategoriItem: true, praJumlah: true } },
        },
      }),
      prisma.activityLog.findMany({
        where: {
          module: {
            in: ["Engine", "Irrigator", "Pipa", "Serah Terima", "Moving Pipa"],
          },
        },
        include: { user: { select: { name: true, username: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

  // 1. Kesiapan Engine per Area & Sumber Air
  const buildEngineMatrix = (sumberFilter?: string) =>
    AREAS.map((area) => {
      const subset = engines.filter(
        (e) =>
          e.wilayah?.kode === area &&
          (!sumberFilter || e.sumberAir === sumberFilter)
      );
      return {
        area,
        Ready: subset.filter((e) => e.kondisi === "Ready").length,
        Perbaikan: subset.filter((e) => e.kondisi === "Perbaikan").length,
        Dipinjam: subset.filter((e) => e.kondisi === "Dipinjam").length,
        FADA: subset.filter((e) => e.kondisi === "FADA").length,
        Total: subset.length,
      };
    });

  // 2. Kesiapan Irrigator per Area & Tipe (ITI / BTI)
  const buildIrrigatorMatrix = (tipeFilter?: string) =>
    AREAS.map((area) => {
      const subset = irrigators.filter(
        (i) =>
          i.wilayah?.kode === area &&
          (!tipeFilter || i.tipe === tipeFilter)
      );
      return {
        area,
        Ready: subset.filter((i) => i.kondisi === "Ready").length,
        Perbaikan: subset.filter((i) => i.kondisi === "Perbaikan").length,
        Dipinjam: subset.filter((i) => i.kondisi === "Dipinjam").length,
        FADA: subset.filter((i) => i.kondisi === "FADA").length,
        Total: subset.length,
      };
    });

  // 3. Capability (Good / Average / Poor)
  const engineCapability = GRADES.map((g) => ({
    name: g,
    value: engines.filter((e) => e.grade === g).length,
  }));
  const irrigatorCapability = GRADES.map((g) => ({
    name: g,
    value: irrigators.filter((i) => i.grade === g).length,
  }));

  const capabilityMatrix = {
    engineByArea: AREAS.map((area) => {
      const sub = engines.filter((e) => e.wilayah?.kode === area);
      return {
        label: area,
        Good: sub.filter((e) => e.grade === "Good").length,
        Average: sub.filter((e) => e.grade === "Average").length,
        Poor: sub.filter((e) => e.grade === "Poor").length,
      };
    }),
    engineByJenis: (["Deep Well", "Reservoir"] as const).map((sumber) => {
      const sub = engines.filter((e) => e.sumberAir === sumber);
      return {
        label: sumber,
        Good: sub.filter((e) => e.grade === "Good").length,
        Average: sub.filter((e) => e.grade === "Average").length,
        Poor: sub.filter((e) => e.grade === "Poor").length,
      };
    }),
    irrigatorByArea: AREAS.map((area) => {
      const sub = irrigators.filter((i) => i.wilayah?.kode === area);
      return {
        label: area,
        Good: sub.filter((i) => i.grade === "Good").length,
        Average: sub.filter((i) => i.grade === "Average").length,
        Poor: sub.filter((i) => i.grade === "Poor").length,
      };
    }),
    irrigatorByJenis: (["ITI", "BTI"] as const).map((tipe) => {
      const sub = irrigators.filter((i) => i.tipe === tipe);
      return {
        label: tipe,
        Good: sub.filter((i) => i.grade === "Good").length,
        Average: sub.filter((i) => i.grade === "Average").length,
        Poor: sub.filter((i) => i.grade === "Poor").length,
      };
    }),
  };

  // 4. Pipa Recap
  const pipaByJenis = ["Galvanis", "HDPE", "PE ROL EX IRRIGATOR"].map((jenis) => {
    const subset = pipas.filter((p) => p.jenisPipa === jenis);
    const good = subset.reduce((s, p) => s + (p.good || 0), 0);
    const average = subset.reduce((s, p) => s + (p.average || 0), 0);
    const poor = subset.reduce((s, p) => s + (p.poor || 0), 0);
    const reject = subset.reduce((s, p) => s + (p.reject || 0), 0);
    return {
      jenisPipa: jenis,
      satuan: subset[0]?.satuan || (jenis === "PE ROL EX IRRIGATOR" ? "Meter" : "Btg"),
      good,
      average,
      poor,
      reject,
      grandTotal: good + average + poor + reject,
    };
  });

  const pipaBtgTotal =
    (pipaByJenis.find((p) => p.jenisPipa === "Galvanis")?.grandTotal ?? 0) +
    (pipaByJenis.find((p) => p.jenisPipa === "HDPE")?.grandTotal ?? 0);
  const peRolTotal =
    pipaByJenis.find((p) => p.jenisPipa === "PE ROL EX IRRIGATOR")?.grandTotal ?? 0;

  // 5. List Unit FADA
  const fadaEngines = engines
    .filter((e) => e.kondisi === "FADA")
    .map((e) => ({ kodeUnit: e.kodeUnit, area: e.wilayah?.kode || "-", tipe: e.tipe }));
  const fadaIrrigators = irrigators
    .filter((i) => i.kondisi === "FADA")
    .map((i) => ({ kodeUnit: i.kodeUnit, area: i.wilayah?.kode || "-", tipe: i.tipe }));

  // 6. Rekap per Tipe Engine (Sheet Inventarisasi: DEC..SPE untuk unit Ready)
  const readyEngines = engines.filter((e) => e.kondisi === "Ready");
  const engineByTipe = ENGINE_TIPES.map((tipe) => {
    const kijung = readyEngines.filter((e) => e.tipe === tipe && e.wilayah?.kode === "Kijung").length;
    const lakop = readyEngines.filter((e) => e.tipe === tipe && e.wilayah?.kode === "Lakop").length;
    const divisi2 = readyEngines.filter((e) => e.tipe === tipe && e.wilayah?.kode === "Divisi 2").length;
    return {
      tipe,
      Kijung: kijung,
      Lakop: lakop,
      Divisi2: divisi2,
      Total: kijung + lakop + divisi2,
    };
  });

  // 7. Cover Unit (Deep Well vs Reservoir untuk unit Ready)
  const totalReadyEngines = readyEngines.length || 1;
  const coverUnit = (["Deep Well", "Reservoir"] as const).map((sumber) => {
    const kijung = readyEngines.filter((e) => e.sumberAir === sumber && e.wilayah?.kode === "Kijung").length;
    const lakop = readyEngines.filter((e) => e.sumberAir === sumber && e.wilayah?.kode === "Lakop").length;
    const divisi2 = readyEngines.filter((e) => e.sumberAir === sumber && e.wilayah?.kode === "Divisi 2").length;
    const total = kijung + lakop + divisi2;
    return {
      sumberAir: sumber,
      Kijung: kijung,
      Lakop: lakop,
      Divisi2: divisi2,
      Total: total,
      persen: Math.round((total / totalReadyEngines) * 100),
    };
  });

  // 8. % Ketersediaan Pipa yg Bisa Digunakan (Sheet Inventarisasi)
  const calcPipaUsability = (areaFilter?: string) => {
    const subset = pipas.filter(
      (p) =>
        (p.jenisPipa === "Galvanis" || p.jenisPipa === "HDPE") &&
        (!areaFilter || p.wilayah?.kode === areaFilter)
    );
    const gaSum = subset.reduce((s, p) => s + p.good + p.average, 0) || 1;
    const gpSum = subset.reduce((s, p) => s + p.good + p.average + p.poor, 0) || 1;

    return (["Galvanis", "HDPE"] as const).map((jenis) => {
      const jSub = subset.filter((p) => p.jenisPipa === jenis);
      const ga = jSub.reduce((s, p) => s + p.good + p.average, 0);
      const gp = jSub.reduce((s, p) => s + p.good + p.average + p.poor, 0);
      return {
        area: areaFilter || "Total",
        jenisPipa: jenis,
        goodAveragePct: Math.round((ga / gaSum) * 100),
        goodPoorPct: Math.round((gp / gpSum) * 100),
      };
    });
  };
  const pipaUsability = [
    ...calcPipaUsability("Lakop"),
    ...calcPipaUsability("Kijung"),
    ...calcPipaUsability("Divisi 2"),
    ...calcPipaUsability(),
  ];

  // 9. % Kalibrasi Engine per Area & Sumber Air (Sheet Summary)
  const buildKalibrasi = (sumberFilter?: string) =>
    AREAS.map((area) => {
      const subset = readyEngines.filter(
        (e) => e.wilayah?.kode === area && (!sumberFilter || e.sumberAir === sumberFilter)
      );
      const sudah = subset.filter((e) => e.kalibrasi === "Sudah").length;
      const belum = subset.length - sudah;
      return {
        area,
        sudah,
        belum,
        persen: subset.length ? Math.round((sudah / subset.length) * 100) : 0,
      };
    });

  const engineReadyCount = readyEngines.length;
  const irrigatorReadyCount = irrigators.filter((i) => i.kondisi === "Ready").length;

  // 8. Rekapitulasi Serah Terima FS ke Wilayah (untuk semua role: Admin, Kijung, Lakop, Divisi 2)
  const serahTerimaWilayahByArea = AREAS.map((area) => {
    const docs = serahTerimaWilayahRows.filter((r) => r.wilayah?.kode === area);
    const selesai = docs.filter((r) => r.status === "Selesai").length;
    const praIrigasi = docs.length - selesai;
    const totalItem = docs.reduce(
      (sum, r) => sum + r.details.reduce((s, d) => s + (d.praJumlah || 1), 0),
      0
    );
    return {
      area,
      Selesai: selesai,
      PraIrigasi: praIrigasi,
      TotalDokumen: docs.length,
      TotalItem: totalItem,
    };
  });

  const KATEGORI_STW = ["Engine", "Irrigator", "Pipa", "Perlengkapan"] as const;
  const serahTerimaWilayahByKategori = KATEGORI_STW.map((kategori) => {
    const countFor = (area: string) =>
      serahTerimaWilayahRows
        .filter((r) => r.wilayah?.kode === area)
        .reduce(
          (sum, r) =>
            sum +
            r.details
              .filter((d) => d.kategoriItem === kategori)
              .reduce((s, d) => s + (d.praJumlah || 1), 0),
          0
        );
    const Kijung = countFor("Kijung");
    const Lakop = countFor("Lakop");
    const Divisi2 = countFor("Divisi 2");
    return {
      kategori,
      Kijung,
      Lakop,
      Divisi2,
      Total: Kijung + Lakop + Divisi2,
    };
  });

  // 9. Posisi Aset per FS: Stay di FS vs Keluar di Wilayah (dari dokumen Pra Irigasi aktif)
  const activeStwRows = serahTerimaWilayahRows.filter((r) => r.status !== "Selesai");
  const countKeluar = (area: string, kategori: "Engine" | "Irrigator" | "Pipa") =>
    activeStwRows
      .filter((r) => r.wilayah?.kode === area)
      .reduce(
        (sum, r) =>
          sum +
          r.details
            .filter((d) => d.kategoriItem === kategori)
            .reduce((s, d) => s + (d.praJumlah || 1), 0),
        0
      );

  const posisiUnitFsWilayah = {
    engine: AREAS.map((area) => {
      const total = engines.filter((e) => e.wilayah?.kode === area).length;
      const keluarDiWilayah = Math.min(total, countKeluar(area, "Engine"));
      return {
        area,
        stayDiFs: Math.max(0, total - keluarDiWilayah),
        keluarDiWilayah,
        total,
      };
    }),
    irrigator: AREAS.map((area) => {
      const total = irrigators.filter((i) => i.wilayah?.kode === area).length;
      const keluarDiWilayah = Math.min(total, countKeluar(area, "Irrigator"));
      return {
        area,
        stayDiFs: Math.max(0, total - keluarDiWilayah),
        keluarDiWilayah,
        total,
      };
    }),
    pipa: AREAS.map((area) => {
      const total = pipas
        .filter((p) => p.wilayah?.kode === area && p.jenisPipa !== "PE ROL EX IRRIGATOR")
        .reduce((sum, p) => sum + (p.good + p.average + p.poor + p.reject || p.stok), 0);
      const keluarDiWilayah = Math.min(total, countKeluar(area, "Pipa"));
      return {
        area,
        stayDiFs: Math.max(0, total - keluarDiWilayah),
        keluarDiWilayah,
        total,
      };
    }),
  };

  return NextResponse.json({
    stats: {
      totalEngine: engines.length,
      engineReady: engineReadyCount,
      engineFada: fadaEngines.length,
      enginePerbaikan: engines.filter((e) => e.kondisi === "Perbaikan").length,
      engineDipinjam: engines.filter((e) => e.kondisi === "Dipinjam").length,
      engineGoodPct: engines.length
        ? Math.round((engines.filter((e) => e.grade === "Good").length / engines.length) * 1000) / 10
        : 0,
      totalIrrigator: irrigators.length,
      irrigatorReady: irrigatorReadyCount,
      irrigatorFada: fadaIrrigators.length,
      irrigatorGoodPct: irrigators.length
        ? Math.round((irrigators.filter((i) => i.grade === "Good").length / irrigators.length) * 1000) / 10
        : 0,
      pipaBtgTotal,
      peRolTotal,
      totalSerahTerima,
      totalSerahTerimaWilayah: serahTerimaWilayahRows.length,
      totalMovingPipa,
    },
    kesiapanEngine: {
      deepWell: buildEngineMatrix("Deep Well"),
      reservoir: buildEngineMatrix("Reservoir"),
      total: buildEngineMatrix(),
    },
    kesiapanIrrigator: {
      iti: buildIrrigatorMatrix("ITI"),
      bti: buildIrrigatorMatrix("BTI"),
      total: buildIrrigatorMatrix(),
    },
    engineCapability,
    irrigatorCapability,
    capabilityMatrix,
    engineByTipe,
    coverUnit,
    pipaUsability,
    kalibrasiSummary: {
      deepWell: buildKalibrasi("Deep Well"),
      reservoir: buildKalibrasi("Reservoir"),
      total: buildKalibrasi(),
    },
    pipaDetail: pipas.map((p) => ({
      id: p.id,
      kodePipa: p.kodePipa,
      area: p.wilayah?.kode || "-",
      jenisPipa: p.jenisPipa,
      satuan: p.satuan,
      good: p.good,
      average: p.average,
      poor: p.poor,
      reject: p.reject,
      grandTotal: p.good + p.average + p.poor + p.reject || p.stok,
    })),
    pipaByJenis,
    fadaList: {
      engines: fadaEngines,
      irrigators: fadaIrrigators,
    },
    statuses: ENGINE_STATUSES,
    serahTerimaWilayah: {
      byArea: serahTerimaWilayahByArea,
      byKategori: serahTerimaWilayahByKategori,
      totals: {
        totalDokumen: serahTerimaWilayahRows.length,
        selesai: serahTerimaWilayahRows.filter((r) => r.status === "Selesai").length,
        praIrigasi: serahTerimaWilayahRows.filter((r) => r.status !== "Selesai").length,
        totalItem: serahTerimaWilayahByArea.reduce((s, a) => s + a.TotalItem, 0),
      },
    },
    posisiUnitFsWilayah,
    recentLogs,
  });
}
