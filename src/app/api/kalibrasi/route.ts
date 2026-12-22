import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, logActivity } from "@/lib/rbac";

const kalibrasiSchema = z.object({
  tanggal: z.string().min(4),
  kategoriUnit: z.enum(["Engine", "Irrigator"]),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  parameterUkur: z.string().min(2).max(120),
  nilaiStandar: z.string().min(1).max(80),
  nilaiTerukur: z.string().min(1).max(80),
  status: z.enum(["Lulus", "Perlu Penyesuaian"]),
  petugas: z.string().min(2).max(100),
  catatan: z.string().max(1000).optional().nullable(),
});

export async function GET() {
  const data = await prisma.kalibrasi.findMany({
    where: { deletedAt: null },
    include: {
      engine: { select: { id: true, kodeUnit: true, merek: true } },
      irrigator: { select: { id: true, kodeUnit: true, namaUnit: true } },
    },
    orderBy: { tanggal: "desc" },
    take: 50,
  });

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = kalibrasiSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data kalibrasi tidak valid." },
      { status: 400 }
    );
  }

  const created = await prisma.kalibrasi.create({
    data: {
      ...parsed.data,
      nomorKalibrasi: `KAL-PG1-${Date.now().toString().slice(-6)}`,
      tanggal: new Date(parsed.data.tanggal),
    },
    include: {
      engine: { select: { id: true, kodeUnit: true, merek: true } },
      irrigator: { select: { id: true, kodeUnit: true, namaUnit: true } },
    },
  });

  await logActivity({
    userId: user.id,
    action: "CREATE",
    module: "Kalibrasi Unit",
    entityId: created.id,
    details: `Kalibrasi ${created.nomorKalibrasi} (${created.parameterUkur}: ${created.status})`,
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
