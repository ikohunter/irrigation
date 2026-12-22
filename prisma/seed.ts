import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Portal Dashboard Irigasi - Estate PG 1 (GGP)...");

  // 1. Roles
  const adminRole = await prisma.role.upsert({
    where: { name: "ADMIN" },
    update: {},
    create: {
      name: "ADMIN",
      description: "Administrator penuh untuk seluruh modul, pengguna, dan master data.",
    },
  });

  const userRole = await prisma.role.upsert({
    where: { name: "USER" },
    update: {},
    create: {
      name: "USER",
      description: "Pengguna operasional untuk input data, inspeksi, dan laporan sesuai hak akses.",
    },
  });

  // 2. Wilayah PG 1
  const wilayahData = [
    { kode: "PG1-W01", nama: "Wilayah 01 (Blok A)", estate: "Estate PG 1", luasHa: 420.5, keterangan: "Area irigasi utara PG 1" },
    { kode: "PG1-W02", nama: "Wilayah 02 (Blok B)", estate: "Estate PG 1", luasHa: 385.0, keterangan: "Area irigasi tengah PG 1" },
    { kode: "PG1-W03", nama: "Wilayah 03 (Blok C)", estate: "Estate PG 1", luasHa: 460.25, keterangan: "Area irigasi selatan PG 1" },
    { kode: "PG1-W04", nama: "Wilayah 04 (Blok D)", estate: "Estate PG 1", luasHa: 310.0, keterangan: "Area irigasi timur PG 1" },
  ];

  const wilayahMap: Record<string, number> = {};
  for (const w of wilayahData) {
    const record = await prisma.wilayah.upsert({
      where: { kode: w.kode },
      update: {},
      create: w,
    });
    wilayahMap[w.kode] = record.id;
  }

  // 3. Users
  const adminHash = await bcrypt.hash("AdminGGP2026!", 12);
  const userHash = await bcrypt.hash("UserGGP2026!", 12);

  const adminUser = await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      email: "admin@ggp.co.id",
      name: "Administrator PG 1",
      passwordHash: adminHash,
      jabatan: "Irrigation System Admin",
      roleId: adminRole.id,
      wilayahId: wilayahMap["PG1-W01"],
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { username: "operator" },
    update: {},
    create: {
      username: "operator",
      email: "operator@ggp.co.id",
      name: "Petugas Irigasi PG 1",
      passwordHash: userHash,
      jabatan: "Field Irrigation Operator",
      roleId: userRole.id,
      wilayahId: wilayahMap["PG1-W02"],
      isActive: true,
    },
  });

  // 4. Initial Preview Engines
  const existingEngines = await prisma.engine.count();
  if (existingEngines === 0) {
    await prisma.engine.createMany({
      data: [
        {
          kodeUnit: "ENG-PG1-001",
          nomorIdentitas: "ID-ENG-001",
          merek: "Perkins",
          tipe: "1104D-44TG2",
          nomorSeri: "PK-2023-8841",
          dayaHp: 110,
          tahunPerolehan: 2023,
          wilayahId: wilayahMap["PG1-W01"],
          kondisi: "Baik",
          statusKetersediaan: "Digunakan",
          catatan: "Unit utama pompa dorong Blok A",
        },
        {
          kodeUnit: "ENG-PG1-002",
          nomorIdentitas: "ID-ENG-002",
          merek: "Cummins",
          tipe: "6BT5.9-G2",
          nomorSeri: "CM-2022-4419",
          dayaHp: 135,
          tahunPerolehan: 2022,
          wilayahId: wilayahMap["PG1-W02"],
          kondisi: "Perlu Perhatian",
          statusKetersediaan: "Perawatan",
          catatan: "Jadwal servis berkala 500 HM",
        },
        {
          kodeUnit: "ENG-PG1-003",
          nomorIdentitas: "ID-ENG-003",
          merek: "Deutz",
          tipe: "BF4M2012C",
          nomorSeri: "DZ-2024-1102",
          dayaHp: 100,
          tahunPerolehan: 2024,
          wilayahId: wilayahMap["PG1-W03"],
          kondisi: "Baik",
          statusKetersediaan: "Tersedia",
          catatan: "Unit cadangan siap operasional",
        },
      ],
    });
  }

  // 5. Initial Preview Irrigators
  const existingIrrigators = await prisma.irrigator.count();
  if (existingIrrigators === 0) {
    await prisma.irrigator.createMany({
      data: [
        {
          kodeUnit: "IRR-PG1-001",
          namaUnit: "Big Gun Traveler #01",
          merek: "Bauer",
          tipe: "Rainstar E55",
          spesifikasi: "Selang PE 110mm x 400m, Debit 65 m3/jam",
          kapasitas: "65 m3/jam",
          wilayahId: wilayahMap["PG1-W01"],
          lokasiOperasional: "Blok A-12",
          kondisi: "Baik",
          statusPenggunaan: "Beroperasi",
        },
        {
          kodeUnit: "IRR-PG1-002",
          namaUnit: "Boom Irrigator #02",
          merek: "Netafim",
          tipe: "Boom-48M",
          spesifikasi: "Lebar semprot 48m, Tekanan kerja 4.5 Bar",
          kapasitas: "50 m3/jam",
          wilayahId: wilayahMap["PG1-W02"],
          lokasiOperasional: "Blok B-04",
          kondisi: "Baik",
          statusPenggunaan: "Siap Pakai",
        },
        {
          kodeUnit: "IRR-PG1-003",
          namaUnit: "Big Gun Traveler #03",
          merek: "Irriland",
          tipe: "Sport 110/350",
          spesifikasi: "Selang PE 110mm x 350m",
          kapasitas: "60 m3/jam",
          wilayahId: wilayahMap["PG1-W03"],
          lokasiOperasional: "Blok C-09",
          kondisi: "Perlu Perhatian",
          statusPenggunaan: "Perawatan",
        },
      ],
    });
  }

  // 6. Initial Preview Pipa
  const existingPipa = await prisma.pipa.count();
  if (existingPipa === 0) {
    await prisma.pipa.createMany({
      data: [
        {
          kodePipa: "PIP-HDPE-6IN",
          jenisPipa: "HDPE",
          diameter: "6 Inch",
          panjangMeter: 6,
          stok: 120,
          satuan: "Batang",
          wilayahId: wilayahMap["PG1-W01"],
          lokasiPenyimpanan: "Gudang Lapangan Wilayah 01",
          kondisi: "Baik",
        },
        {
          kodePipa: "PIP-ALU-4IN",
          jenisPipa: "Aluminium",
          diameter: "4 Inch",
          panjangMeter: 6,
          stok: 85,
          satuan: "Batang",
          wilayahId: wilayahMap["PG1-W02"],
          lokasiPenyimpanan: "Gudang Lapangan Wilayah 02",
          kondisi: "Baik",
        },
        {
          kodePipa: "PIP-PVC-4IN",
          jenisPipa: "PVC",
          diameter: "4 Inch",
          panjangMeter: 4,
          stok: 40,
          satuan: "Batang",
          wilayahId: wilayahMap["PG1-W03"],
          lokasiPenyimpanan: "Gudang Lapangan Wilayah 03",
          kondisi: "Perlu Perhatian",
        },
      ],
    });
  }

  // 7. Initial Preview Sumber Air
  const existingSumber = await prisma.sumberAir.count();
  if (existingSumber === 0) {
    await prisma.sumberAir.createMany({
      data: [
        {
          kode: "AIR-PG1-001",
          nama: "Embung Utama Blok A",
          jenis: "Embung",
          wilayahId: wilayahMap["PG1-W01"],
          kapasitasM3: 25000,
          kondisi: "Normal",
          ketersediaanAir: "Melimpah",
          kondisiSaluran: "Baik",
        },
        {
          kode: "AIR-PG1-002",
          nama: "Intake Sungai Way Seputih",
          jenis: "Sungai",
          wilayahId: wilayahMap["PG1-W02"],
          kapasitasM3: 45000,
          kondisi: "Normal",
          ketersediaanAir: "Cukup",
          kondisiSaluran: "Baik",
        },
      ],
    });
  }

  // 8. Initial Preview Inspeksi & Kalibrasi
  const existingInspeksi = await prisma.inspeksi.count();
  if (existingInspeksi === 0) {
    const firstEngine = await prisma.engine.findFirst();
    const firstIrrigator = await prisma.irrigator.findFirst();
    const firstSumber = await prisma.sumberAir.findFirst();

    if (firstEngine) {
      await prisma.inspeksi.create({
        data: {
          nomorInspeksi: "INS-PG1-202612-001",
          tanggal: new Date("2026-12-10"),
          kategori: "Engine",
          wilayahId: firstEngine.wilayahId,
          engineId: firstEngine.id,
          inspectorId: adminUser.id,
          inspectorName: adminUser.name,
          hasilKeseluruhan: "Layak",
          catatanKerusakan: "Tidak ada temuan kritis.",
          rekomendasi: "Lanjutkan monitoring rutin jam operasi.",
          details: {
            create: [
              { itemPeriksa: "Pemeriksaan Mesin & Suara", status: "Baik", nilaiUkur: "Normal" },
              { itemPeriksa: "Pemeriksaan Level & Kualitas Oli", status: "Baik", nilaiUkur: "Full / Bersih" },
              { itemPeriksa: "Pemeriksaan Radiator & Pendingin", status: "Baik", nilaiUkur: "82°C" },
              { itemPeriksa: "Pemeriksaan Kebocoran Bahan Bakar/Oli", status: "Baik", nilaiUkur: "Nihil" },
            ],
          },
        },
      });
    }

    if (firstIrrigator) {
      await prisma.inspeksi.create({
        data: {
          nomorInspeksi: "INS-PG1-202612-002",
          tanggal: new Date("2026-12-12"),
          kategori: "Irrigator",
          wilayahId: firstIrrigator.wilayahId,
          irrigatorId: firstIrrigator.id,
          inspectorId: adminUser.id,
          inspectorName: adminUser.name,
          hasilKeseluruhan: "Perlu Perhatian",
          catatanKerusakan: "Seal sambungan selang utama sedikit rembes.",
          rekomendasi: "Ganti seal karet sebelum jadwal penyiraman berikutnya.",
          details: {
            create: [
              { itemPeriksa: "Sistem Penyiraman & Nozzle", status: "Baik", nilaiUkur: "Merata" },
              { itemPeriksa: "Tekanan Air Kerja", status: "Baik", nilaiUkur: "4.6 Bar" },
              { itemPeriksa: "Kondisi Pompa & Impeller", status: "Baik", nilaiUkur: "Stabil" },
              { itemPeriksa: "Saluran & Sambungan Selang", status: "Perlu Perhatian", nilaiUkur: "Rembes ringan" },
            ],
          },
        },
      });
    }

    if (firstSumber) {
      await prisma.inspeksi.create({
        data: {
          nomorInspeksi: "INS-PG1-202612-003",
          tanggal: new Date("2026-12-14"),
          kategori: "Sumber Air",
          wilayahId: firstSumber.wilayahId,
          sumberAirId: firstSumber.id,
          inspectorId: adminUser.id,
          inspectorName: adminUser.name,
          hasilKeseluruhan: "Layak",
          catatanKerusakan: "Debit air stabil.",
          rekomendasi: "Pembersihan gulma di sekitar pintu air tiap 2 minggu.",
          details: {
            create: [
              { itemPeriksa: "Kondisi Sumber Air", status: "Baik", nilaiUkur: "Jernih" },
              { itemPeriksa: "Ketersediaan Debit Air", status: "Baik", nilaiUkur: "85% Kapasitas" },
              { itemPeriksa: "Kondisi Saluran Intake", status: "Baik", nilaiUkur: "Bersih" },
            ],
          },
        },
      });
    }
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
