import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const realisasiSchema = z.object({
  tanggal: z.string().min(4),
  wilayahId: z.coerce.number().int().positive(),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  kegiatan: z.string().min(2).max(150),
  targetHa: z.coerce.number().min(0),
  realisasiHa: z.coerce.number().min(0),
  jamOperasi: z.coerce.number().min(0).optional().nullable(),
  status: z.enum(["Berjalan", "Selesai", "Tertunda"]).default("Selesai"),
  catatan: z.string().max(1000).optional().nullable(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const wilayahId = searchParams.get("wilayahId");
  const status = searchParams.get("status");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 10)));

  const where = {
    deletedAt: null,
    ...(wilayahId ? { wilayahId: Number(wilayahId) } : {}),
    ...(status ? { status } : {}),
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
            { kegiatan: { contains: search } },
            { catatan: { contains: search } },
            { engine: { kodeUnit: { contains: search } } },
            { irrigator: { kodeUnit: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, data, allForStats, wilayahList] = await Promise.all([
    prisma.realisasiIrigasi.count({ where }),
    prisma.realisasiIrigasi.findMany({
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
    prisma.realisasiIrigasi.findMany({
      where: { deletedAt: null, ...(wilayahId ? { wilayahId: Number(wilayahId) } : {}) },
      select: {
        wilayahId: true,
        targetHa: true,
        realisasiHa: true,
        jamOperasi: true,
        status: true,
      },
    }),
    prisma.wilayah.findMany({ select: { id: true, kode: true, nama: true } }),
  ]);

  let totalTargetHa = 0;
  let totalRealisasiHa = 0;
  let totalJamOperasi = 0;
  const byWilayahMap = new Map<number, { targetHa: number; realisasiHa: number }>();
  const byStatusMap = new Map<string, number>();

  for (const row of allForStats) {
    const t = Number(row.targetHa || 0);
    const r = Number(row.realisasiHa || 0);
    const j = Number(row.jamOperasi || 0);
    totalTargetHa += t;
    totalRealisasiHa += r;
    totalJamOperasi += j;

    const wEntry = byWilayahMap.get(row.wilayahId) || { targetHa: 0, realisasiHa: 0 };
    wEntry.targetHa += t;
    wEntry.realisasiHa += r;
    byWilayahMap.set(row.wilayahId, wEntry);

    byStatusMap.set(row.status, (byStatusMap.get(row.status) || 0) + 1);
  }

  const byWilayah = wilayahList.map((w) => {
    const stats = byWilayahMap.get(w.id) || { targetHa: 0, realisasiHa: 0 };
    return {
      name: w.kode,
      targetHa: Number(stats.targetHa.toFixed(2)),
      realisasiHa: Number(stats.realisasiHa.toFixed(2)),
    };
  });

  const byStatus = Array.from(byStatusMap.entries()).map(([name, value]) => ({ name, value }));

  return NextResponse.json({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    summary: {
      totalTargetHa: Number(totalTargetHa.toFixed(2)),
      totalRealisasiHa: Number(totalRealisasiHa.toFixed(2)),
      totalJamOperasi: Number(totalJamOperasi.toFixed(2)),
      persentaseCapaian:
        totalTargetHa > 0 ? Number(((totalRealisasiHa / totalTargetHa) * 100).toFixed(1)) : 0,
    },
    charts: { byWilayah, byStatus },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = realisasiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data realisasi tidak valid.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const areaError = requireAreaAccess(user, parsed.data.wilayahId);
  if (areaError) return areaError;

  const created = await prisma.realisasiIrigasi.create({
    data: {
      tanggal: new Date(parsed.data.tanggal),
      wilayahId: parsed.data.wilayahId,
      engineId: parsed.data.engineId || null,
      irrigatorId: parsed.data.irrigatorId || null,
      kegiatan: parsed.data.kegiatan,
      targetHa: parsed.data.targetHa,
      realisasiHa: parsed.data.realisasiHa,
      jamOperasi: parsed.data.jamOperasi ?? null,
      status: parsed.data.status,
      catatan: parsed.data.catatan || null,
    },
  });

  await logActivity({
    userId: user.id,
    action: "CREATE",
    module: "Realisasi Irigasi",
    entityId: created.id,
    details: `Menambah realisasi ${created.kegiatan} (${created.realisasiHa} Ha)`,
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
