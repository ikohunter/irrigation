import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const wilayahs = await prisma.wilayah.findMany({
    where: { kode: { in: ["Kijung", "Lakop", "Divisi 2"] } },
  });
  const byKode = new Map(wilayahs.map((w) => [w.kode, w]));

  const areas = [
    { kode: "Kijung", username: "kijung" },
    { kode: "Lakop", username: "lakop" },
    { kode: "Divisi 2", username: "divisi2" },
  ];

  const templates = [
    {
      kategoriUnit: "Engine",
      jenisPerawatan: "Penggantian Filter Solar & Oli Mesin",
      sparepart: "Filter Solar (1 pcs), Filter Oli (1 pcs), Oli SAE 15W-40 (12 L)",
      downtime: "Tidak",
      status: "Selesai",
      teknisi: "Tim Mekanik FS",
      deskripsi: "Perawatan berkala 250 jam kerja, mesin kembali normal.",
      daysAgo: 6,
      workDaysAgo: 5,
    },
    {
      kategoriUnit: "Irrigator",
      jenisPerawatan: "Perbaikan Seal Drum & Pelumasan Gearbox",
      sparepart: "Mechanical Seal 4 Inch (1 set), Grease EP-2 (1 kg)",
      downtime: "Ya",
      status: "Proses Perbaikan",
      teknisi: "Tim Mekanik FS",
      deskripsi: "Kebocoran pada seal hose drum saat tekanan tinggi, sedang dalam perbaikan.",
      daysAgo: 2,
      workDaysAgo: null,
    },
  ];

  let created = 0;

  for (const area of areas) {
    const w = byKode.get(area.kode);
    if (!w) continue;

    const eng = await prisma.engine.findFirst({
      where: { deletedAt: null, wilayahId: w.id },
      orderBy: { kodeUnit: "asc" },
    });
    const irr = await prisma.irrigator.findFirst({
      where: { deletedAt: null, wilayahId: w.id },
      orderBy: { kodeUnit: "asc" },
    });

    for (const tpl of templates) {
      const unitIdField =
        tpl.kategoriUnit === "Engine"
          ? { engineId: eng?.id ?? null, irrigatorId: null }
          : { engineId: null, irrigatorId: irr?.id ?? null };

      const existing = await prisma.maintenance.findFirst({
        where: {
          deletedAt: null,
          wilayahId: w.id,
          kategoriUnit: tpl.kategoriUnit,
          jenisPerawatan: tpl.jenisPerawatan,
        },
      });
      if (existing) continue;

      const tgl = new Date(Date.now() - tpl.daysAgo * 86400000);
      const tglKerja = tpl.workDaysAgo
        ? new Date(Date.now() - tpl.workDaysAgo * 86400000)
        : null;

      await prisma.maintenance.create({
        data: {
          tanggal: tgl,
          username: area.username,
          kategoriUnit: tpl.kategoriUnit,
          ...unitIdField,
          wilayahId: w.id,
          jenisPerawatan: tpl.jenisPerawatan,
          sparepart: tpl.sparepart,
          tanggalPengerjaan: tglKerja,
          downtime: tpl.downtime,
          teknisi: tpl.teknisi,
          status: tpl.status,
          deskripsi: tpl.deskripsi,
        },
      });

      const unitKode =
        tpl.kategoriUnit === "Engine" ? eng?.kodeUnit ?? "-" : irr?.kodeUnit ?? "-";
      console.log(
        `Sample perbaikan: ${area.kode} | ${tpl.kategoriUnit} ${unitKode} | ${tpl.jenisPerawatan} (${tpl.status})`
      );
      created++;
    }
  }

  console.log(`SEED_PERBAIKAN_OK: ${created} data sample perbaikan unit ditambahkan.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
