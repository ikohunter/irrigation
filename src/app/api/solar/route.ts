import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const solarSchema = z.object({
  tanggal: z.string().min(4),
  engineId: z.coerce.number().int().positive(),
  jumlahLiter: z.coerce.number().positive(),
  hourMeter: z.coerce.number().min(0).optional().nullable(),
  operator: z.string().max(100).optional().nullable(),
  keterangan: z.string().max(1000).optional().nullable(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const wilayahId = searchParams.get("wilayahId");
  const engineId = searchParams.get("engineId");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 10)));

  const where = {
    deletedAt: null,
    ...(engineId ? { engineId: Number(engineId) } : {}),
    ...(wilayahId ? { engine: { wilayahId: Number(wilayahId) } } : {}),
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
            { operator: { contains: search } },
            { keterangan: { contains: search } },
            { engine: { kodeUnit: { contains: search } } },
            { engine: { merek: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, data, allForStats] = await Promise.all([
    prisma.penggunaanSolar.count({ where }),
    prisma.penggunaanSolar.findMany({
      where,
      include: {
        engine: {
          select: {
            id: true,
            kodeUnit: true,
            merek: true,
            tipe: true,
            wilayah: { select: { id: true, kode: true, nama: true } },
          },
        },
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.penggunaanSolar.findMany({
      where: {
        deletedAt: null,
        ...(wilayahId ? { engine: { wilayahId: Number(wilayahId) } } : {}),
      },
      include: {
        engine: { select: { kodeUnit: true, wilayah: { select: { kode: true } } } },
      },
      orderBy: { tanggal: "asc" },
    }),
  ]);

  let totalLiter = 0;
  const byEngineMap = new Map<string, number>();
  const byWilayahMap = new Map<string, number>();

  for (const row of allForStats) {
    const liter = Number(row.jumlahLiter || 0);
    totalLiter += liter;
    const kode = row.engine?.kodeUnit || "-";
    byEngineMap.set(kode, (byEngineMap.get(kode) || 0) + liter);
    const wKode = row.engine?.wilayah?.kode || "Lainnya";
    byWilayahMap.set(wKode, (byWilayahMap.get(wKode) || 0) + liter);
  }

  const byEngine = Array.from(byEngineMap.entries())
    .map(([name, liter]) => ({ name, liter: Number(liter.toFixed(1)) }))
    .sort((a, b) => b.liter - a.liter)
    .slice(0, 8);

  const byWilayah = Array.from(byWilayahMap.entries()).map(([name, value]) => ({
    name,
    value: Number(value.toFixed(1)),
  }));

  return NextResponse.json({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    summary: {
      totalLiter: Number(totalLiter.toFixed(1)),
      totalPengisian: allForStats.length,
      avgLiter: allForStats.length > 0 ? Number((totalLiter / allForStats.length).toFixed(1)) : 0,
    },
    charts: { byEngine, byWilayah },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = solarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data pengisian solar tidak valid.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const engine = await prisma.engine.findUnique({ where: { id: parsed.data.engineId } });
  if (!engine || engine.deletedAt) {
    return NextResponse.json({ error: "Unit engine tidak ditemukan." }, { status: 404 });
  }

  const areaError = requireAreaAccess(user, engine.wilayahId);
  if (areaError) return areaError;

  const created = await prisma.penggunaanSolar.create({
    data: {
      tanggal: new Date(parsed.data.tanggal),
      engineId: parsed.data.engineId,
      jumlahLiter: parsed.data.jumlahLiter,
      hourMeter: parsed.data.hourMeter ?? null,
      operator: parsed.data.operator || user.name,
      keterangan: parsed.data.keterangan || null,
    },
  });

  await logActivity({
    userId: user.id,
    action: "CREATE",
    module: "Monitoring Solar",
    entityId: created.id,
    details: `Pengisian solar ${engine.kodeUnit} sebanyak ${created.jumlahLiter} L`,
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
