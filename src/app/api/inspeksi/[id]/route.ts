import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logActivity } from "@/lib/rbac";

const approvalSchema = z.object({
  approvalStatus: z.enum(["Approved", "Rejected"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  const { id } = await context.params;
  const numId = Number(id);
  if (!numId) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  const body = await req.json();
  const parsed = approvalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Status approval tidak valid (harus Approved atau Rejected)." },
      { status: 400 }
    );
  }

  const existing = await prisma.inspeksi.findUnique({ where: { id: numId } });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Data inspeksi tidak ditemukan." }, { status: 404 });
  }

  const updated = await prisma.inspeksi.update({
    where: { id: numId },
    data: {
      approvalStatus: parsed.data.approvalStatus,
      approvedBy: user.name,
      approvedAt: new Date(),
    } as Record<string, unknown>,
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Inspeksi Irigasi",
    entityId: updated.id,
    details: `${parsed.data.approvalStatus} inspeksi ${updated.nomorInspeksi} oleh ${user.name}`,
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

  const deleted = await prisma.inspeksi.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Inspeksi Irigasi",
    entityId: deleted.id,
    details: `Menghapus inspeksi ${deleted.nomorInspeksi}`,
  });

  return NextResponse.json({ success: true });
}
