import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DIVISI2_RAW_LOCATIONS = [
  "W05 (069B2 070A)",
  "W05 (069E 071D3)",
  "W05 (069E 071D)",
  "W05 (069A2 071A1)",
  "W05 (068A)",
  "W05 (068A 072AD)",
  "W05 (068A 068C)",
  "W05 (068C 072H1)",
  "W05 (068D)",
  "W05 (073D1)",
  "W05 (074G 075BC)",
  "W05 (068A 072D_1)",
  "W05 (068A 072B)",
  "W05 (066T)",
  "W05 (071D3)",
  "W05 (082J2)",
  "W05 (066T)",
  "W05 (066G1)",
  "W05 (069C)",
  "W05 (068A)",
  "W05 (082I)",
  "W05 (082A)",
  "W05 (071B2)",
  "W05 (074G)",
  "W06 (076F Kolam1)",
  "W06 (076F Kolam1)",
  "W06 (078EF)",
  "W06 (077C1)",
  "W06 (089BC)",
  "W06 (089F)",
  "W06 (077C)",
  "W06 (076B 090A)",
  "W06 (076B 090BD)",
  "W06 (076B 090D)",
  "W06 (090E 091E)",
  "W06 (091CE)",
  "W06 (091CF)",
  "W06 (090EG 091C)",
  "W06 (090G 091A)",
  "W06 (091A 092D)",
  "W06 (077D 078M)",
  "W06 (075I 077B2)",
  "W06 (075G 077B)",
  "W06 (077A1)",
  "W06 (076E2)",
  "W06 (075E)",
  "W06 (094E Kolam1)",
  "W06 (094E Kolam2)",
  "W06 (095G Kolam1)",
  "W06 (095G Kolam2)",
  "W06 (092E)",
  "W06 (078B)",
  "W06 (077C)",
  "W06 (076C)",
  "W06 (091E)",
  "W06 (090A)",
  "W06 (093C)",
  "W06 (094D)",
  "W06 (094I)",
  "W06 (095D)",
  "W07 (099G 100C)",
  "W07 (099B1 G)",
  "W07 (098I)",
  "W07 (083A)",
  "W07 (082B 084B)",
  "W07 (084AB)",
  "W07 (084A 085M)",
  "W07 (081AS 085M)",
  "W07 (085A)",
  "W07 (081B1 085A)",
  "W07 (086A1)",
  "W07 (080A)",
  "W07 (080C)",
  "W07 (080D)",
  "W07 (079H)",
  "W07 (079A1)",
  "W07 (087B1 D)",
  "W07 (087C K)",
  "W07 (079E 079F)",
  "W07 (086A2)",
  "W07 (087K)",
  "W07 (087F)",
  "W07 (099G)",
  "W07 (097A1 D1)",
  "W07 (079A1 C)",
  "W07 (099B1)",
  "W07 (099B2)",
  "W07 (096I)",
  "W07 (099D)",
  "W07 (085E Kolam1)",
  "W07 (085E Kolam2)",
  "W07 (096BC)",
  "W07 (079E)",
  "W07 (080B1)",
  "W07 (086F)",
  "W07 (085D)",
  "W07 (098C)",
  "W07 (096E)",
  "W07 (097H)",
  "W07 (099F)",
  "W07 (100B)",
  "W07 (084B)",
  "W07 (083B)",
];

async function main() {
  const divisi2 = await prisma.wilayah.findFirst({
    where: {
      OR: [{ kode: "Divisi 2" }, { nama: { contains: "Divisi 2" } }],
    },
  });
  if (!divisi2) throw new Error("Wilayah Divisi 2 tidak ditemukan.");

  const unique = Array.from(new Set(DIVISI2_RAW_LOCATIONS.map((s) => s.trim())));
  const rows = unique.map((kodeLokasi) => ({
    wilayahId: divisi2.id,
    kodeWilayah: kodeLokasi.startsWith("W07")
      ? "W07"
      : kodeLokasi.startsWith("W06")
      ? "W06"
      : "W05",
    kodeLokasi,
  }));

  const res = await prisma.wilayahIrigasiFs.createMany({
    data: rows,
    skipDuplicates: true,
  });

  console.log(
    `SEED_DIVISI2_LOKASI_OK: ${res.count} lokasi baru ditambahkan (total unik: ${rows.length}).`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
