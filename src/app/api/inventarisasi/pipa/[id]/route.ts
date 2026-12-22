import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  jenisPipa: z.string().min(2).max(80).optional(),
  satuan: z.string().min(1).max(30).optional(),
  good: z.coerce.number().int().nonnegative().optional(),
  average: z.coerce.number().int().nonnegative().optional(),
  poor: z.coerce.number().int().nonnegative().optional(),
  reject: z.coerce.number().int().nonnegative().optional(),
  wilayahId: z.coerce.number().int().positive().optional(),
  lokasiPenyimpanan: z.string().max(150).optional().nullable(),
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

  const existing = await prisma.pipa.findUnique({ where: { id: numId } });
  if (!existing) return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });

  const areaErr = requireAreaAccess(user, existing.wilayahId);
  if (areaErr) return areaErr;
  if (parsed.data.wilayahId) {
    const targetErr = requireAreaAccess(user, parsed.data.wilayahId);
    if (targetErr) return targetErr;
  }

  const good = parsed.data.good ?? existing.good;
  const average = parsed.data.average ?? existing.average;
  const poor = parsed.data.poor ?? existing.poor;
  const reject = parsed.data.reject ?? existing.reject;
  const stok = good + average + poor + reject;

  const updated = await prisma.pipa.update({
    where: { id: numId },
    data: {
      ...parsed.data,
      good,
      average,
      poor,
      reject,
      stok,
    },
    include: { wilayah: { select: { id: true, kode: true, nama: true } } },
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Pipa",
    entityId: updated.id,
    details: `Memperbarui stok pipa ${updated.kodePipa} (total: ${stok} ${updated.satuan})`,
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

  const deleted = await prisma.pipa.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Pipa",
    entityId: deleted.id,
    details: `Menghapus pipa ${deleted.kodePipa}`,
  });

  return NextResponse.json({ success: true });
}
