import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DIMENSIONS = [
  { panjang: 120, lebar: 60, tinggi: 50 },  // 360.000
  { panjang: 100, lebar: 55, tinggi: 50 },  // 275.000
  { panjang: 140, lebar: 70, tinggi: 55 },  // 539.000
  { panjang: 110, lebar: 60, tinggi: 45 },  // 297.000
  { panjang: 130, lebar: 65, tinggi: 50 },  // 422.500
  { panjang: 115, lebar: 55, tinggi: 50 },  // 316.250
];

async function main() {
  const areas = [
    { kode: "Kijung", username: "kijung" },
    { kode: "Lakop", username: "lakop" },
    { kode: "Divisi 2", username: "divisi2" },
  ];

  let created = 0;
  let dimIdx = 0;

  for (const area of areas) {
    const engines = await prisma.engine.findMany({
      where: {
        deletedAt: null,
        wilayah: { kode: area.kode },
        kalibrasiTangki: null,
      },
      orderBy: { kodeUnit: "asc" },
      take: 2,
    });

    for (const eng of engines) {
      const dim = DIMENSIONS[dimIdx % DIMENSIONS.length];
      dimIdx++;
      const totalVolume =
        Math.round(dim.panjang * dim.lebar * dim.tinggi * 1000) / 1000;

      await prisma.kalibrasiTangki.upsert({
        where: { engineId: eng.id },
        update: {
          panjangTangki: dim.panjang,
          lebarTangki: dim.lebar,
          tinggiTangki: dim.tinggi,
          totalVolume,
          tanggalUpdate: new Date(),
          username: area.username,
        },
        create: {
          engineId: eng.id,
          panjangTangki: dim.panjang,
          lebarTangki: dim.lebar,
          tinggiTangki: dim.tinggi,
          totalVolume,
          tanggalUpdate: new Date(),
          username: area.username,
        },
      });
      await prisma.engine.update({
        where: { id: eng.id },
        data: { kapasitasTangki: totalVolume },
      });

      console.log(
        `Sample tangki: ${eng.kodeUnit} (${area.kode}) -> ${dim.panjang} x ${dim.lebar} x ${dim.tinggi} cm (Volume: ${totalVolume.toLocaleString("id-ID")})`
      );
      created++;
    }
  }

  console.log(`SEED_KALIBRASI_TANGKI_OK: ${created} data sample kalibrasi tangki ditambahkan.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
