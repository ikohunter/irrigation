import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const KIJUNG_RAW_LOCATIONS = [
  "W01 (001C 006B)",
  "W01 (005B C D E F)",
  "W01 (003A 003B)",
  "W01 (004M)",
  "W01 (010C 014F)",
  "W01 (009F 012B)",
  "W01 (011C)",
  "W01 (020D 021E1)",
  "W01 (011C3 020G)",
  "W01 (011C 021E1)",
  "W01 (020G 021E1)",
  "W01 (012D 012E)",
  "W01 (012A)",
  "W01 (003D E H)",
  "W01 (004CJ)",
  "W01 (012E)",
  "W01 (013D G)",
  "W01 (007A E)",
  "W01 (008A C C2)",
  "W01 (001B1)",
  "W01 (002C)",
  "W01 (002B2)",
  "W01 (004C2)",
  "W01 (021F1)",
  "W01 (020B 021F1)",
  "W01 (020K 022D)",
  "W01 (020K 022C)",
  "W01 (004J)",
  "W01 (020C)",
  "W01 (004I)",
  "W01 (003C 004A)",
  "W01 (008A C Kolam1)",
  "W01 (008A C Kolam2)",
  "W01 (004J2)",
  "W01 (007A)",
  "W01 (021D Kolam1)",
  "W01 (021D Kolam2)",
  "W01 (007F)",
  "W01 (006E)",
  "W01 (003F)",
  "W01 (004F)",
  "W01 (005G)",
  "W01 (009C)",
  "W01 (013D)",
  "W01 (012F)",
  "W01 (021B)",
  "W01 (020D)",
  "W02 (019B I G)",
  "W02 (019B D)",
  "W02 (018BC 019A)",
  "W02 (023B 024B1)",
  "W02 (024D)",
  "W02 (024F)",
  "W02 (013F 014E)",
  "W02 (013F)",
  "W02 (017J1 014I1)",
  "W02 (017J1 018G 014I1)",
  "W02 (017J1 018G)",
  "W02 (017L)",
  "W02 (018D2)",
  "W02 (017B2)",
  "W02 (017C M)",
  "W02 (017C G)",
  "W02 (036B2 035D)",
  "W02 (017D1 024G3)",
  "W02 (024G 025G)",
  "W02 (025B)",
  "W02 (025E)",
  "W02 (025F)",
  "W02 (030C1 E)",
  "W02 (030B1 H H1)",
  "W02 (030H1)",
  "W02 (034B D2)",
  "W02 (034B C)",
  "W02 (031A2 034C)",
  "W02 (024A)",
  "W02 (034D)",
  "W02 (033D)",
  "W02 (033D 045D)",
  "W02 (032A 031E)",
  "W02 (032A 024C)",
  "W02 (033D 034E1)",
  "W02 (029C2)",
  "W02 (033B1 032C)",
  "W02 (019G)",
  "W02 (014A)",
  "W02 (017J)",
  "W02 (017G)",
  "W02 (025D)",
  "W02 (033B)",
  "W02 (030H)",
];

async function main() {
  const kijung = await prisma.wilayah.findFirst({ where: { kode: "Kijung" } });
  if (!kijung) throw new Error("Wilayah Kijung tidak ditemukan.");

  const unique = Array.from(new Set(KIJUNG_RAW_LOCATIONS.map((s) => s.trim())));
  const rows = unique.map((kodeLokasi) => ({
    wilayahId: kijung.id,
    kodeWilayah: kodeLokasi.startsWith("W02") ? "W02" : "W01",
    kodeLokasi,
  }));

  const res = await prisma.wilayahIrigasiFs.createMany({
    data: rows,
    skipDuplicates: true,
  });

  console.log(`SEED_KIJUNG_LOKASI_OK: ${res.count} lokasi baru ditambahkan (total unik: ${rows.length}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
