import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  tanggal: z.string().min(4).optional(),
  wilayahId: z.coerce.number().int().positive().optional(),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  kegiatan: z.string().min(2).max(150).optional(),
  targetHa: z.coerce.number().min(0).optional(),
  realisasiHa: z.coerce.number().min(0).optional(),
  jamOperasi: z.coerce.number().min(0).optional().nullable(),
  status: z.enum(["Berjalan", "Selesai", "Tertunda"]).optional(),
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

  const existing = await prisma.realisasiIrigasi.findUnique({ where: { id: numId } });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const targetWilayahId = parsed.data.wilayahId ?? existing.wilayahId;
  const areaError = requireAreaAccess(user, targetWilayahId);
  if (areaError) return areaError;

  const updated = await prisma.realisasiIrigasi.update({
    where: { id: numId },
    data: {
      ...(parsed.data.tanggal ? { tanggal: new Date(parsed.data.tanggal) } : {}),
      ...(parsed.data.wilayahId !== undefined ? { wilayahId: parsed.data.wilayahId } : {}),
      ...(parsed.data.engineId !== undefined ? { engineId: parsed.data.engineId } : {}),
      ...(parsed.data.irrigatorId !== undefined ? { irrigatorId: parsed.data.irrigatorId } : {}),
      ...(parsed.data.kegiatan !== undefined ? { kegiatan: parsed.data.kegiatan } : {}),
      ...(parsed.data.targetHa !== undefined ? { targetHa: parsed.data.targetHa } : {}),
      ...(parsed.data.realisasiHa !== undefined ? { realisasiHa: parsed.data.realisasiHa } : {}),
      ...(parsed.data.jamOperasi !== undefined ? { jamOperasi: parsed.data.jamOperasi } : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.catatan !== undefined ? { catatan: parsed.data.catatan } : {}),
    },
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Realisasi Irigasi",
    entityId: updated.id,
    details: `Memperbarui realisasi ${updated.kegiatan}`,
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

  const deleted = await prisma.realisasiIrigasi.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Realisasi Irigasi",
    entityId: deleted.id,
    details: `Menghapus realisasi ${deleted.kegiatan}`,
  });

  return NextResponse.json({ success: true });
}
