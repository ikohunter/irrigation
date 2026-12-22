import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

function parseDates(rows, dateFields) {
  return rows.map((row) => {
    const copy = { ...row };
    for (const f of dateFields) {
      if (copy[f]) copy[f] = new Date(copy[f]);
    }
    return copy;
  });
}

async function importTable(name, rows, fn) {
  if (!rows || rows.length === 0) {
    console.log(`- ${name}: 0 rows (skipped)`);
    return;
  }
  await fn(rows);
  console.log(`+ ${name}: ${rows.length} rows imported`);
}

async function main() {
  const inPath = path.join(process.cwd(), "prisma", "mysql-export.json");
  if (!fs.existsSync(inPath)) {
    throw new Error(`File backup tidak ditemukan: ${inPath}`);
  }

  const data = JSON.parse(fs.readFileSync(inPath, "utf-8"));
  console.log(`Memulai impor data backup (${data.exportedAt}) ke Supabase PostgreSQL...`);

  await importTable("roles", parseDates(data.roles, ["createdAt", "updatedAt"]), (rows) =>
    prisma.role.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("wilayah", parseDates(data.wilayah, ["deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.wilayah.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("users", parseDates(data.users, ["lastLoginAt", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.user.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("engines", parseDates(data.engines, ["deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.engine.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("irrigators", parseDates(data.irrigators, ["deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.irrigator.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("pipa", parseDates(data.pipa, ["deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.pipa.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("serah_terima", parseDates(data.serahTerima, ["tanggal", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.serahTerima.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("detail_serah_terima", data.detailSerahTerima, (rows) =>
    prisma.detailSerahTerima.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("moving_pipa", parseDates(data.movingPipa, ["tanggal", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.movingPipa.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("detail_moving_pipa", data.detailMovingPipa, (rows) =>
    prisma.detailMovingPipa.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("realisasi_irigasi", parseDates(data.realisasiIrigasi, ["tanggal", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.realisasiIrigasi.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("penggunaan_solar", parseDates(data.penggunaanSolar, ["tanggal", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.penggunaanSolar.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("early_warning", parseDates(data.earlyWarning, ["tanggalTemuan", "jadwalPerawatan", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.earlyWarning.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("sumber_air", parseDates(data.sumberAir, ["deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.sumberAir.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("inspeksi", parseDates(data.inspeksi, ["tanggal", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.inspeksi.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("detail_inspeksi", data.detailInspeksi, (rows) =>
    prisma.detailInspeksi.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("kalibrasi", parseDates(data.kalibrasi, ["tanggalKalibrasi", "berlakuHingga", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.kalibrasi.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("kalibrasi_tangki", parseDates(data.kalibrasiTangki, ["tanggalUpdate", "createdAt", "updatedAt"]), (rows) =>
    prisma.kalibrasiTangki.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("kalibrasi_engine", parseDates(data.kalibrasiEngine, ["tanggalKalibrasi", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.kalibrasiEngine.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("biaya_operasional", parseDates(data.biayaOperasional, ["tanggal", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.biayaOperasional.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("maintenance", parseDates(data.maintenance, ["tanggal", "tanggalPengerjaan", "deletedAt", "createdAt", "updatedAt"]), (rows) =>
    prisma.maintenance.createMany({ data: rows, skipDuplicates: true })
  );
  await importTable("activity_logs", parseDates(data.activityLogs, ["createdAt"]), (rows) =>
    prisma.activityLog.createMany({ data: rows, skipDuplicates: true })
  );

  // Reset PostgreSQL serial sequences agar ID baru tidak bentrok
  const tables = [
    "roles",
    "wilayah",
    "users",
    "engine",
    "irrigators",
    "pipa",
    "serah_terima",
    "detail_serah_terima",
    "moving_pipa",
    "detail_moving_pipa",
    "realisasi_irigasi",
    "penggunaan_solar",
    "early_warning",
    "sumber_air",
    "inspeksi",
    "detail_inspeksi",
    "kalibrasi",
    "kalibrasi_tangki",
    "kalibrasi_engine",
    "biaya_operasional",
    "maintenance",
    "activity_logs",
  ];

  for (const t of tables) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('${t}', 'id'), COALESCE((SELECT MAX(id) FROM ${t}), 1), true);`
    );
  }

  console.log("Selesai! Seluruh data dan sequence PostgreSQL berhasil disinkronkan ke Supabase.");
}

main()
  .catch((err) => {
    console.error("IMPORT_ERROR:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
