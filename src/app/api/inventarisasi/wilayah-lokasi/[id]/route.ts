import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  wilayahId: z.coerce.number().int().positive().optional(),
  kodeWilayah: z.string().min(1).max(30).optional(),
  kodeLokasi: z.string().min(2).max(120).optional(),
  namaLokasi: z.string().max(150).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAdmin();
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
        { error: parsed.error.issues[0]?.message || "Data lokasi tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.wilayahIrigasiFs.update({
      where: { id: numId },
      data: {
        ...(parsed.data.wilayahId ? { wilayahId: parsed.data.wilayahId } : {}),
        ...(parsed.data.kodeWilayah ? { kodeWilayah: parsed.data.kodeWilayah.trim() } : {}),
        ...(parsed.data.kodeLokasi ? { kodeLokasi: parsed.data.kodeLokasi.trim() } : {}),
        ...(parsed.data.namaLokasi !== undefined ? { namaLokasi: parsed.data.namaLokasi?.trim() || null } : {}),
      },
      include: { wilayah: { select: { id: true, kode: true, nama: true } } },
    });

    await logActivity({
      userId: user.id,
      action: "UPDATE",
      module: "Master Wilayah Lokasi FS",
      entityId: updated.id,
      details: `Memperbarui kode lokasi menjadi ${updated.kodeLokasi} (FS ${updated.wilayah.kode})`,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("Update wilayah lokasi error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui kode lokasi (pastikan tidak duplikat)." },
      { status: 400 }
    );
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

  const deleted = await prisma.wilayahIrigasiFs.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Master Wilayah Lokasi FS",
    entityId: deleted.id,
    details: `Menghapus kode lokasi ${deleted.kodeLokasi}`,
  });

  return NextResponse.json({ success: true });
}
