import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  tanggal: z.string().min(4).optional(),
  kategori: z
    .enum(["Solar", "Perawatan Engine", "Perbaikan Irrigator", "Operasional"])
    .optional(),
  wilayahId: z.coerce.number().int().positive().optional(),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  nominal: z.coerce.number().positive().optional(),
  keterangan: z.string().max(1000).optional().nullable(),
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

  const existing = await prisma.biayaOperasional.findUnique({ where: { id: numId } });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const areaError = requireAreaAccess(user, parsed.data.wilayahId ?? existing.wilayahId);
  if (areaError) return areaError;

  const updated = await prisma.biayaOperasional.update({
    where: { id: numId },
    data: {
      ...(parsed.data.tanggal ? { tanggal: new Date(parsed.data.tanggal) } : {}),
      ...(parsed.data.kategori !== undefined ? { kategori: parsed.data.kategori } : {}),
      ...(parsed.data.wilayahId !== undefined ? { wilayahId: parsed.data.wilayahId } : {}),
      ...(parsed.data.engineId !== undefined ? { engineId: parsed.data.engineId } : {}),
      ...(parsed.data.irrigatorId !== undefined ? { irrigatorId: parsed.data.irrigatorId } : {}),
      ...(parsed.data.nominal !== undefined ? { nominal: parsed.data.nominal } : {}),
      ...(parsed.data.keterangan !== undefined ? { keterangan: parsed.data.keterangan } : {}),
    },
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Summary Cost",
    entityId: updated.id,
    details: `Memperbarui biaya ${updated.kategori}`,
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

  const deleted = await prisma.biayaOperasional.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Summary Cost",
    entityId: deleted.id,
    details: `Menghapus catatan biaya ID ${deleted.id}`,
  });

  return NextResponse.json({ success: true });
}
