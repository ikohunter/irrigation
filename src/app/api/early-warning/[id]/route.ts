import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  tingkat: z.enum(["Normal", "Perlu Perhatian", "Kondisi Kritis"]).optional(),
  statusPenanganan: z.enum(["Terbuka", "Ditangani", "Selesai"]).optional(),
  judul: z.string().min(2).max(150).optional(),
  deskripsi: z.string().max(1000).optional().nullable(),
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

  const existing = await prisma.earlyWarning.findUnique({
    where: { id: numId },
    include: {
      engine: { select: { wilayahId: true } },
      irrigator: { select: { wilayahId: true } },
    },
  });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  const unitWilayahId = existing.engine?.wilayahId ?? existing.irrigator?.wilayahId;
  if (unitWilayahId) {
    const areaError = requireAreaAccess(user, unitWilayahId);
    if (areaError) return areaError;
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const updated = await prisma.earlyWarning.update({
    where: { id: numId },
    data: {
      ...(parsed.data.tingkat !== undefined ? { tingkat: parsed.data.tingkat } : {}),
      ...(parsed.data.statusPenanganan !== undefined
        ? { statusPenanganan: parsed.data.statusPenanganan }
        : {}),
      ...(parsed.data.judul !== undefined ? { judul: parsed.data.judul } : {}),
      ...(parsed.data.deskripsi !== undefined ? { deskripsi: parsed.data.deskripsi } : {}),
    },
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Early Warning Unit",
    entityId: updated.id,
    details: `Update EW: ${updated.judul} (${updated.tingkat} / ${updated.statusPenanganan})`,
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

  const deleted = await prisma.earlyWarning.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Early Warning Unit",
    entityId: deleted.id,
    details: `Menghapus peringatan dini: ${deleted.judul}`,
  });

  return NextResponse.json({ success: true });
}
