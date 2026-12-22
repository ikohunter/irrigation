import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, logActivity } from "@/lib/rbac";

const sumberAirSchema = z.object({
  kode: z.string().min(2).max(50),
  nama: z.string().min(2).max(120),
  jenis: z.string().min(2).max(60),
  wilayahId: z.coerce.number().int().positive(),
  kapasitasM3: z.coerce.number().nonnegative().optional().nullable(),
  kondisi: z.string().default("Normal"),
  ketersediaanAir: z.string().default("Cukup"),
  kondisiSaluran: z.string().default("Baik"),
});

export async function GET() {
  const data = await prisma.sumberAir.findMany({
    where: { deletedAt: null },
    include: { wilayah: { select: { id: true, kode: true, nama: true } } },
    orderBy: { kode: "asc" },
  });

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = sumberAirSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data sumber air tidak valid." },
      { status: 400 }
    );
  }

  const created = await prisma.sumberAir.create({
    data: parsed.data,
    include: { wilayah: { select: { id: true, kode: true, nama: true } } },
  });

  await logActivity({
    userId: user.id,
    action: "CREATE",
    module: "Sumber Air",
    entityId: created.id,
    details: `Menambahkan sumber air ${created.kode} - ${created.nama}`,
  });

  return NextResponse.json({ data: created }, { status: 201 });
}
