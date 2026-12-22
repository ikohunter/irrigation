import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const costSchema = z.object({
  tanggal: z.string().min(4),
  kategori: z.enum([
    "Solar",
    "Perawatan Engine",
    "Perbaikan Irrigator",
    "Operasional",
  ]),
  wilayahId: z.coerce.number().int().positive(),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  nominal: z.coerce.number().positive(),
  keterangan: z.string().max(1000).optional().nullable(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const kategori = searchParams.get("kategori");
  const wilayahId = searchParams.get("wilayahId");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 10)));

  const where = {
    deletedAt: null,
    ...(kategori ? { kategori } : {}),
    ...(wilayahId ? { wilayahId: Number(wilayahId) } : {}),
    ...(startDate || endDate
      ? {
          tanggal: {
            ...(startDate ? { gte: new Date(startDate) } : {}),
            ...(endDate ? { lte: new Date(`${endDate}T23:59:59`) } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { keterangan: { contains: search } },
            { kategori: { contains: search } },
            { engine: { kodeUnit: { contains: search } } },
            { irrigator: { kodeUnit: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, data, allForStats, wilayahList] = await Promise.all([
    prisma.biayaOperasional.count({ where }),
    prisma.biayaOperasional.findMany({
      where,
      include: {
        wilayah: { select: { id: true, kode: true, nama: true } },
        engine: { select: { id: true, kodeUnit: true, merek: true } },
        irrigator: { select: { id: true, kodeUnit: true, namaUnit: true } },
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.biayaOperasional.findMany({
      where: {
        deletedAt: null,
        ...(wilayahId ? { wilayahId: Number(wilayahId) } : {}),
      },
      select: {
        tanggal: true,
        kategori: true,
        wilayahId: true,
        nominal: true,
      },
      orderBy: { tanggal: "asc" },
    }),
    prisma.wilayah.findMany({ select: { id: true, kode: true, nama: true } }),
  ]);

  let totalNominal = 0;
  let totalSolar = 0;
  let totalPerawatanEngine = 0;
  let totalPerbaikanIrrigator = 0;
  let totalOperasional = 0;
  const byWilayahMap = new Map<number, number>();
  const byBulanMap = new Map<string, number>();

  for (const row of allForStats) {
    const val = Number(row.nominal || 0);
    totalNominal += val;
    if (row.kategori === "Solar") totalSolar += val;
    else if (row.kategori === "Perawatan Engine") totalPerawatanEngine += val;
    else if (row.kategori === "Perbaikan Irrigator") totalPerbaikanIrrigator += val;
    else totalOperasional += val;

    byWilayahMap.set(row.wilayahId, (byWilayahMap.get(row.wilayahId) || 0) + val);

    const d = new Date(row.tanggal);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    byBulanMap.set(monthKey, (byBulanMap.get(monthKey) || 0) + val);
  }

  return NextResponse.json({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    summary: {
      totalNominal,
      totalSolar,
      totalPerawatanEngine,
      totalPerbaikanIrrigator,
      totalOperasional,
    },
    charts: {
      byKategori: [
        { name: "Solar", value: totalSolar },
        { name: "Perawatan Engine", value: totalPerawatanEngine },
        { name: "Perbaikan Irrigator", value: totalPerbaikanIrrigator },
        { name: "Operasional", value: totalOperasional },
      ].filter((x) => x.value > 0),
      byWilayah: wilayahList.map((w) => ({
        name: w.kode,
        nominal: byWilayahMap.get(w.id) || 0,
      })),
      byBulan: Array.from(byBulanMap.entries()).map(([bulan, nominal]) => ({
        name: bulan,
        nominal,
      })),
    },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = costSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data biaya operasional tidak valid.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const areaError = requireAreaAccess(user, parsed.data.wilayahId);
  if (areaError) return areaError;

  const created = await prisma.biayaOperasional.create({
    data: {
      tanggal: new Date(parsed.data.tanggal),
      kategori: parsed.data.kategori,
      wilayahId: parsed.data.wilayahId,
      engineId: parsed.data.engineId || null,
      irrigatorId: parsed.data.irrigatorId || null,
      nominal: parsed.data.nominal,
      keterangan: parsed.data.keterangan || null,
    },
  });

  await logActivity({
    userId: user.id,
    action: "CREATE",
    module: "Summary Cost",
    entityId: created.id,
    details: `Mencatat biaya ${created.kategori} Rp ${Number(created.nominal).toLocaleString("id-ID")}`,
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
