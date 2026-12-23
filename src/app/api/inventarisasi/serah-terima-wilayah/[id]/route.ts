import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAdmin, requireAreaAccess, logActivity } from "@/lib/rbac";

const updateAfterSchema = z.object({
  tglDikembalikan: z.string().min(4),
  afterPenyerahNama: z.string().min(2).max(100),
  afterPenyerahJabatan: z.string().min(2).max(100),
  afterPenerimaNama: z.string().min(2).max(100),
  afterPenerimaJabatan: z.string().min(2).max(100),
  catatanKeluhan: z.string().max(2000).optional().nullable(),
  details: z
    .array(
      z.object({
        id: z.coerce.number().int().positive(),
        afterJumlah: z.coerce.number().int().nonnegative(),
        afterKondisi: z.enum(["Normal", "Tidak Normal"]),
        keterangan: z.string().max(150).optional().nullable(),
      })
    )
    .min(1),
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

  const existing = await prisma.serahTerimaWilayah.findUnique({
    where: { id: numId },
    include: { details: true },
  });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  }

  const areaErr = requireAreaAccess(user, existing.wilayahId);
  if (areaErr) return areaErr;

  try {
    const body = await req.json();
    const parsed = updateAfterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data After Irigasi tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      for (const item of d.details) {
        const orig = existing.details.find((x) => x.id === item.id);
        if (!orig) continue;
        const varian = orig.praJumlah - item.afterJumlah;
        const ket =
          item.keterangan?.trim() ||
          (varian === 0 && item.afterKondisi === "Normal"
            ? "Sesuai"
            : varian !== 0
            ? `Selisih ${varian}`
            : "Perlu Pengecekan");

        await tx.detailSerahTerimaWilayah.update({
          where: { id: item.id },
          data: {
            afterJumlah: item.afterJumlah,
            afterKondisi: item.afterKondisi,
            varianJumlah: varian,
            keterangan: ket,
          },
        });
      }

      return tx.serahTerimaWilayah.update({
        where: { id: numId },
        data: {
          tglDikembalikan: new Date(d.tglDikembalikan),
          afterPenyerahNama: d.afterPenyerahNama,
          afterPenyerahJabatan: d.afterPenyerahJabatan,
          afterPenerimaNama: d.afterPenerimaNama,
          afterPenerimaJabatan: d.afterPenerimaJabatan,
          catatanKeluhan: d.catatanKeluhan ?? existing.catatanKeluhan,
          status: "After Irigasi (Selesai)",
        },
        include: {
          wilayah: { select: { id: true, kode: true, nama: true } },
          details: { orderBy: { id: "asc" } },
        },
      });
    });

    await logActivity({
      userId: user.id,
      action: "UPDATE",
      module: "Serah Terima FS ke Wilayah",
      entityId: updated.id,
      details: `Melengkapi After Irigasi ${updated.nomorDokumen} (${updated.tujuanWilayah})`,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("Update serah terima wilayah error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data After Irigasi." },
      { status: 500 }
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
  if (!numId) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  const deleted = await prisma.serahTerimaWilayah.update({
    where: { id: numId },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: "DELETE",
    module: "Serah Terima FS ke Wilayah",
    entityId: deleted.id,
    details: `Menghapus dokumen ${deleted.nomorDokumen}`,
  });

  return NextResponse.json({ success: true });
}
