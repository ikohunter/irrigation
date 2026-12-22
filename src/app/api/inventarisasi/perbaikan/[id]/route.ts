import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateSchema = z.object({
  jenisPerawatan: z.string().min(2).max(150).optional(),
  sparepart: z.string().max(1000).optional().nullable(),
  tanggalPengerjaan: z.string().optional().nullable(),
  downtime: z.enum(["Ya", "Tidak"]).optional(),
  status: z.enum(["Proses Perbaikan", "Selesai"]).optional(),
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

  const existing = await prisma.maintenance.findUnique({ where: { id: numId } });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Data perbaikan tidak ditemukan." }, { status: 404 });
  }

  if (existing.wilayahId) {
    const areaErr = requireAreaAccess(user, existing.wilayahId);
    if (areaErr) return areaErr;
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data tidak valid." },
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.maintenance.update({
      where: { id: numId },
      data: {
        ...parsed.data,
        ...(parsed.data.tanggalPengerjaan !== undefined
          ? {
              tanggalPengerjaan: parsed.data.tanggalPengerjaan
                ? new Date(parsed.data.tanggalPengerjaan)
                : null,
            }
          : {}),
      },
      include: {
        wilayah: { select: { id: true, kode: true, nama: true } },
        engine: { select: { id: true, kodeUnit: true, tipe: true } },
        irrigator: { select: { id: true, kodeUnit: true, tipe: true } },
      },
    });

    if (parsed.data.status) {
      const nextKondisi = parsed.data.status === "Selesai" ? "Ready" : "Perbaikan";
      if (rec.engineId) {
        await tx.engine.update({
          where: { id: rec.engineId },
          data: { kondisi: nextKondisi, statusKetersediaan: nextKondisi },
        });
      } else if (rec.irrigatorId) {
        await tx.irrigator.update({
          where: { id: rec.irrigatorId },
          data: { kondisi: nextKondisi, statusPenggunaan: nextKondisi },
        });
      }
    }

    return rec;
  });

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Data Perbaikan",
    entityId: updated.id,
    details: `Memperbarui perbaikan #${updated.id} (status: ${updated.status})`,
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

  const deleted = await prisma.maintenance.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Data Perbaikan",
    entityId: deleted.id,
    details: `Menghapus data perbaikan #${deleted.id}`,
  });

  return NextResponse.json({ success: true });
}
