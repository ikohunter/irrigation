import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const ewSchema = z.object({
  tanggal: z.string().min(4),
  kategoriUnit: z.enum(["Engine", "Irrigator"]),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  tingkat: z.enum(["Normal", "Perlu Perhatian", "Kondisi Kritis"]),
  judul: z.string().min(2).max(150),
  deskripsi: z.string().max(1000).optional().nullable(),
  statusPenanganan: z.enum(["Terbuka", "Ditangani", "Selesai"]).default("Terbuka"),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const tingkat = searchParams.get("tingkat");
  const statusPenanganan = searchParams.get("statusPenanganan");
  const kategoriUnit = searchParams.get("kategoriUnit");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 10)));

  const where = {
    deletedAt: null,
    ...(tingkat ? { tingkat } : {}),
    ...(statusPenanganan ? { statusPenanganan } : {}),
    ...(kategoriUnit ? { kategoriUnit } : {}),
    ...(search
      ? {
          OR: [
            { judul: { contains: search } },
            { deskripsi: { contains: search } },
            { engine: { kodeUnit: { contains: search } } },
            { irrigator: { kodeUnit: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, data, allForStats] = await Promise.all([
    prisma.earlyWarning.count({ where }),
    prisma.earlyWarning.findMany({
      where,
      include: {
        engine: {
          select: {
            id: true,
            kodeUnit: true,
            merek: true,
            wilayah: { select: { id: true, kode: true, nama: true } },
          },
        },
        irrigator: {
          select: {
            id: true,
            kodeUnit: true,
            namaUnit: true,
            wilayah: { select: { id: true, kode: true, nama: true } },
          },
        },
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.earlyWarning.findMany({
      where: { deletedAt: null },
      select: { tingkat: true, statusPenanganan: true, kategoriUnit: true },
    }),
  ]);

  let totalKritis = 0;
  let totalPerhatian = 0;
  let totalNormal = 0;
  let totalTerbuka = 0;
  const byStatusMap = new Map<string, number>();

  for (const row of allForStats) {
    if (row.tingkat === "Kondisi Kritis") totalKritis++;
    else if (row.tingkat === "Perlu Perhatian") totalPerhatian++;
    else totalNormal++;

    if (row.statusPenanganan !== "Selesai") totalTerbuka++;
    byStatusMap.set(row.statusPenanganan, (byStatusMap.get(row.statusPenanganan) || 0) + 1);
  }

  return NextResponse.json({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    summary: {
      totalKritis,
      totalPerhatian,
      totalNormal,
      totalTerbuka,
      totalAll: allForStats.length,
    },
    charts: {
      byTingkat: [
        { name: "Normal", value: totalNormal },
        { name: "Perlu Perhatian", value: totalPerhatian },
        { name: "Kondisi Kritis", value: totalKritis },
      ],
      byStatus: Array.from(byStatusMap.entries()).map(([name, value]) => ({ name, value })),
    },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = ewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data peringatan dini tidak valid.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  let unitWilayahId: number | null = null;
  if (parsed.data.kategoriUnit === "Engine" && parsed.data.engineId) {
    const engine = await prisma.engine.findUnique({ where: { id: parsed.data.engineId } });
    unitWilayahId = engine?.wilayahId ?? null;
  } else if (parsed.data.kategoriUnit === "Irrigator" && parsed.data.irrigatorId) {
    const irrigator = await prisma.irrigator.findUnique({ where: { id: parsed.data.irrigatorId } });
    unitWilayahId = irrigator?.wilayahId ?? null;
  }

  if (unitWilayahId) {
    const areaError = requireAreaAccess(user, unitWilayahId);
    if (areaError) return areaError;
  }

  const created = await prisma.earlyWarning.create({
    data: {
      tanggal: new Date(parsed.data.tanggal),
      kategoriUnit: parsed.data.kategoriUnit,
      engineId: parsed.data.kategoriUnit === "Engine" ? parsed.data.engineId || null : null,
      irrigatorId: parsed.data.kategoriUnit === "Irrigator" ? parsed.data.irrigatorId || null : null,
      tingkat: parsed.data.tingkat,
      judul: parsed.data.judul,
      deskripsi: parsed.data.deskripsi || null,
      statusPenanganan: parsed.data.statusPenanganan,
    },
  });

  await logActivity({
    userId: user.id,
    action: "CREATE",
    module: "Early Warning Unit",
    entityId: created.id,
    details: `[${created.tingkat}] ${created.judul}`,
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
