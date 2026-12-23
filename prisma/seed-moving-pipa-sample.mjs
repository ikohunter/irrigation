import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const wilayahs = await prisma.wilayah.findMany({
    where: { kode: { in: ["Kijung", "Lakop", "Divisi 2"] } },
  });
  const byKode = new Map(wilayahs.map((w) => [w.kode, w]));

  const kijung = byKode.get("Kijung");
  const lakop = byKode.get("Lakop");
  const divisi2 = byKode.get("Divisi 2");

  if (!kijung || !lakop || !divisi2) {
    throw new Error("Master Wilayah Kijung / Lakop / Divisi 2 tidak ditemukan.");
  }

  const routes = [
    {
      nomorReferensi: "MP-PG1-202601",
      asal: kijung,
      tujuan: lakop,
      penanggungJawab: "Andi Prasetyo (FS Kijung)",
      status: "Selesai",
      keterangan: "Bantuan tambahan pipa HDPE untuk kebutuhan penyiraman blok W03 Lakop.",
      jumlah: 25,
      kondisiPipa: "Good",
      daysAgo: 8,
    },
    {
      nomorReferensi: "MP-PG1-202602",
      asal: lakop,
      tujuan: divisi2,
      penanggungJawab: "Dedi Kurniawan (FS Lakop)",
      status: "Selesai",
      keterangan: "Perpindahan pipa Galvanis 6 Inch untuk jalur booster W05 Divisi 2.",
      jumlah: 15,
      kondisiPipa: "Good",
      daysAgo: 5,
    },
    {
      nomorReferensi: "MP-PG1-202603",
      asal: divisi2,
      tujuan: kijung,
      penanggungJawab: "Rizky Pratama (FS Divisi 2)",
      status: "Selesai",
      keterangan: "Pengembalian stok pipa HDPE cadangan ke area Kijung.",
      jumlah: 20,
      kondisiPipa: "Average",
      daysAgo: 2,
    },
  ];

  let created = 0;

  for (const r of routes) {
    const exists = await prisma.movingPipa.findUnique({
      where: { nomorReferensi: r.nomorReferensi },
    });
    if (exists) continue;

    const pipa = await prisma.pipa.findFirst({
      where: {
        deletedAt: null,
        wilayahId: r.asal.id,
        jenisPipa: { not: "PE ROL EX IRRIGATOR" },
      },
      orderBy: { id: "asc" },
    });
    if (!pipa) continue;

    await prisma.movingPipa.create({
      data: {
        nomorReferensi: r.nomorReferensi,
        tanggal: new Date(Date.now() - r.daysAgo * 86400000),
        wilayahAsalId: r.asal.id,
        wilayahTujuanId: r.tujuan.id,
        penanggungJawab: r.penanggungJawab,
        status: r.status,
        keterangan: r.keterangan,
        details: {
          create: [
            {
              pipaId: pipa.id,
              jumlah: r.jumlah,
              kondisiPipa: r.kondisiPipa,
              catatan: `Dipindahkan dari ${r.asal.kode} ke ${r.tujuan.kode}`,
            },
          ],
        },
      },
    });

    console.log(
      `Sample moving pipa: ${r.nomorReferensi} | ${r.asal.kode} -> ${r.tujuan.kode} | ${pipa.jenisPipa} (${r.jumlah} ${pipa.satuan})`
    );
    created++;
  }

  console.log(`SEED_MOVING_PIPA_OK: ${created} data sample moving pipa ditambahkan.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
