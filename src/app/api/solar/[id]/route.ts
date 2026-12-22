import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  tanggal: z.string().min(4).optional(),
  engineId: z.coerce.number().int().positive().optional(),
  jumlahLiter: z.coerce.number().positive().optional(),
  hourMeter: z.coerce.number().min(0).optional().nullable(),
  operator: z.string().max(100).optional().nullable(),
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

  const existing = await prisma.penggunaanSolar.findUnique({
    where: { id: numId },
    include: { engine: { select: { wilayahId: true, kodeUnit: true } } },
  });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  const areaError = requireAreaAccess(user, existing.engine.wilayahId);
  if (areaError) return areaError;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  }

  const updated = await prisma.penggunaanSolar.update({
    where: { id: numId },
    data: {
      ...(parsed.data.tanggal ? { tanggal: new Date(parsed.data.tanggal) } : {}),
      ...(parsed.data.engineId !== undefined ? { engineId: parsed.data.engineId } : {}),
      ...(parsed.data.jumlahLiter !== undefined ? { jumlahLiter: parsed.data.jumlahLiter } : {}),
      ...(parsed.data.hourMeter !== undefined ? { hourMeter: parsed.data.hourMeter } : {}),
      ...(parsed.data.operator !== undefined ? { operator: parsed.data.operator } : {}),
      ...(parsed.data.keterangan !== undefined ? { keterangan: parsed.data.keterangan } : {}),
    },
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Monitoring Solar",
    entityId: updated.id,
    details: `Memperbarui catatan solar ${existing.engine.kodeUnit}`,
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

  const deleted = await prisma.penggunaanSolar.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Monitoring Solar",
    entityId: deleted.id,
    details: `Menghapus catatan solar ID ${deleted.id}`,
  });

  return NextResponse.json({ success: true });
}
