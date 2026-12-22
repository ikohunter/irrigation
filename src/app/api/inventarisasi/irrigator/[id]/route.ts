import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  kodeUnit: z.string().min(2).max(50).optional(),
  tipe: z.string().min(1).max(80).optional(),
  tahunPerolehan: z.coerce.number().int().min(1980).max(2100).optional().nullable(),
  panjangPe: z.string().max(40).optional().nullable(),
  grade: z.string().max(20).optional().nullable(),
  pressureGauge: z.string().max(30).optional().nullable(),
  speedController: z.string().max(30).optional().nullable(),
  wilayahId: z.coerce.number().int().positive().optional(),
  lokasiOperasional: z.string().max(150).optional().nullable(),
  kondisi: z.string().min(2).max(40).optional(),
  catatan: z.string().max(1000).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const numId = Number(id);
  if (!numId) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data tidak valid." },
      { status: 400 }
    );
  }

  const existing = await prisma.irrigator.findUnique({ where: { id: numId } });
  if (!existing) return NextResponse.json({ error: "Unit tidak ditemukan." }, { status: 404 });

  const areaErr = requireAreaAccess(user, existing.wilayahId);
  if (areaErr) return areaErr;
  if (parsed.data.wilayahId) {
    const targetErr = requireAreaAccess(user, parsed.data.wilayahId);
    if (targetErr) return targetErr;
  }

  const updated = await prisma.irrigator.update({
    where: { id: numId },
    data: {
      ...parsed.data,
      ...(parsed.data.kondisi ? { statusPenggunaan: parsed.data.kondisi } : {}),
    },
    include: { wilayah: { select: { id: true, kode: true, nama: true } } },
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Irrigator",
    entityId: updated.id,
    details: `Memperbarui irrigator ${updated.kodeUnit} (${updated.kondisi})`,
  });

  return NextResponse.json({ data: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const numId = Number(id);
  if (!numId) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  const deleted = await prisma.irrigator.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Irrigator",
    entityId: deleted.id,
    details: `Menghapus irrigator ${deleted.kodeUnit}`,
  });

  return NextResponse.json({ success: true });
}
