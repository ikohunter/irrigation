import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  kodeUnit: z.string().min(2).max(50).optional(),
  merek: z.string().max(80).optional(),
  tipe: z.string().min(1).max(80).optional(),
  tahunPerolehan: z.coerce.number().int().min(1980).max(2100).optional().nullable(),
  sumberAir: z.string().max(40).optional().nullable(),
  kalibrasi: z.string().max(20).optional().nullable(),
  kapasitasTangki: z.coerce.number().nonnegative().optional().nullable(),
  grade: z.string().max(20).optional().nullable(),
  rpm: z.string().max(30).optional().nullable(),
  hm: z.string().max(30).optional().nullable(),
  thermalIndicator: z.string().max(30).optional().nullable(),
  ampereCharge: z.string().max(30).optional().nullable(),
  wilayahId: z.coerce.number().int().positive().optional(),
  kondisi: z.string().min(2).max(40).optional(),
  statusKetersediaan: z.string().min(2).max(40).optional(),
  fotoUrl: z.string().max(255).optional().nullable(),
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
  if (!numId) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.engine.findUnique({ where: { id: numId } });
    if (!existing) return NextResponse.json({ error: "Unit tidak ditemukan." }, { status: 404 });

    const areaErr = requireAreaAccess(user, existing.wilayahId);
    if (areaErr) return areaErr;
    if (parsed.data.wilayahId) {
      const targetErr = requireAreaAccess(user, parsed.data.wilayahId);
      if (targetErr) return targetErr;
    }

    const updated = await prisma.engine.update({
      where: { id: numId },
      data: {
        ...parsed.data,
        ...(parsed.data.kondisi ? { statusKetersediaan: parsed.data.kondisi } : {}),
      },
      include: { wilayah: { select: { id: true, kode: true, nama: true } } },
    });

    await logActivity({
      userId: user.id,
      action: "UPDATE",
      module: "Engine",
      entityId: updated.id,
      details: `Memperbarui engine ${updated.kodeUnit} (${updated.kondisi}, Grade: ${updated.grade})`,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("Update engine error:", err);
    return NextResponse.json({ error: "Gagal memperbarui engine." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const numId = Number(id);
  if (!numId) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  const deleted = await prisma.engine.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Engine",
    entityId: deleted.id,
    details: `Menghapus (soft-delete) engine ${deleted.kodeUnit}`,
  });

  return NextResponse.json({ success: true });
}
