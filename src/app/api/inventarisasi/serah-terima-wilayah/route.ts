import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const itemSchema = z.object({
  kategoriItem: z.enum(["Engine", "Irrigator", "Peralatan"]),
  referensiId: z.coerce.number().int().positive().optional().nullable(),
  namaItem: z.string().min(2).max(180),
  praJumlah: z.coerce.number().int().positive().default(1),
  satuan: z.string().min(1).max(30).default("unit"),
  praKondisi: z.enum(["Normal", "Tidak Normal"]).default("Normal"),
  afterJumlah: z.coerce.number().int().nonnegative().optional().nullable(),
  afterKondisi: z.enum(["Normal", "Tidak Normal"]).optional().nullable(),
  keterangan: z.string().max(150).optional().nullable(),
});

const createSchema = z.object({
  pg: z.string().min(1).max(30).default("PG 1"),
  wilayahId: z.coerce.number().int().positive(),
  fsLabel: z.string().min(2).max(100),
  tujuanWilayah: z.string().min(2).max(120),
  tglDiserahkan: z.string().min(4),
  tglDikembalikan: z.string().optional().nullable(),
  praPenyerahNama: z.string().min(2).max(100),
  praPenyerahJabatan: z.string().min(2).max(100).default("Ka.Sie Field Support PG 1"),
  praPenerimaNama: z.string().min(2).max(100),
  praPenerimaJabatan: z.string().min(2).max(100),
  afterPenyerahNama: z.string().max(100).optional().nullable(),
  afterPenyerahJabatan: z.string().max(100).optional().nullable(),
  afterPenerimaNama: z.string().max(100).optional().nullable(),
  afterPenerimaJabatan: z.string().max(100).optional().nullable(),
  catatanKeluhan: z.string().max(2000).optional().nullable(),
  details: z.array(itemSchema).min(1, "Minimal 1 item wajib diisi."),
});

export async function GET(req: NextRequest) {
  const sessionUser = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const wilayahId = searchParams.get("wilayahId");
  const effectiveWilayahId =
    sessionUser && sessionUser.role === "USER" && sessionUser.wilayahId
      ? sessionUser.wilayahId
      : wilayahId
      ? Number(wilayahId)
      : undefined;

  const data = await prisma.serahTerimaWilayah.findMany({
    where: {
      deletedAt: null,
      ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
      ...(search
        ? {
            OR: [
              { nomorDokumen: { contains: search } },
              { fsLabel: { contains: search } },
              { tujuanWilayah: { contains: search } },
              { praPenyerahNama: { contains: search } },
              { praPenerimaNama: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      wilayah: { select: { id: true, kode: true, nama: true } },
      details: { orderBy: { id: "asc" } },
    },
    orderBy: [{ tglDiserahkan: "desc" }, { id: "desc" }],
    take: 100,
  });

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data serah terima FS ke Wilayah tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const areaErr = requireAreaAccess(user, d.wilayahId);
    if (areaErr) return areaErr;

    const hasAfter = Boolean(d.tglDikembalikan && d.tglDikembalikan.trim() !== "");
    const nomorDokumen = `FS-WIL-${Date.now().toString().slice(-6)}`;

    const created = await prisma.serahTerimaWilayah.create({
      data: {
        nomorDokumen,
        pg: d.pg,
        wilayahId: d.wilayahId,
        fsLabel: d.fsLabel,
        tujuanWilayah: d.tujuanWilayah,
        tglDiserahkan: new Date(d.tglDiserahkan),
        tglDikembalikan: hasAfter ? new Date(d.tglDikembalikan!) : null,
        praPenyerahNama: d.praPenyerahNama,
        praPenyerahJabatan: d.praPenyerahJabatan,
        praPenerimaNama: d.praPenerimaNama,
        praPenerimaJabatan: d.praPenerimaJabatan,
        afterPenyerahNama: d.afterPenyerahNama || null,
        afterPenyerahJabatan: d.afterPenyerahJabatan || null,
        afterPenerimaNama: d.afterPenerimaNama || null,
        afterPenerimaJabatan: d.afterPenerimaJabatan || null,
        catatanKeluhan: d.catatanKeluhan || null,
        status: hasAfter ? "After Irigasi (Selesai)" : "Pra Irigasi",
        createdById: user.id,
        details: {
          create: d.details.map((item) => {
            const afterJml = item.afterJumlah ?? (hasAfter ? item.praJumlah : null);
            const afterKnd = item.afterKondisi ?? (hasAfter ? item.praKondisi : null);
            const varian = afterJml !== null ? item.praJumlah - afterJml : null;
            const ket =
              item.keterangan?.trim() ||
              (varian === 0 && afterKnd === "Normal"
                ? "Sesuai"
                : varian !== null && varian !== 0
                ? `Selisih ${varian}`
                : afterKnd === "Tidak Normal"
                ? "Perlu Pengecekan"
                : null);
            return {
              kategoriItem: item.kategoriItem,
              referensiId: item.referensiId ?? null,
              namaItem: item.namaItem,
              praJumlah: item.praJumlah,
              satuan: item.satuan,
              praKondisi: item.praKondisi,
              afterJumlah: afterJml,
              afterKondisi: afterKnd,
              varianJumlah: varian,
              keterangan: ket,
            };
          }),
        },
      },
      include: {
        wilayah: { select: { id: true, kode: true, nama: true } },
        details: { orderBy: { id: "asc" } },
      },
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Serah Terima FS ke Wilayah",
      entityId: created.id,
      details: `Membuat BAST ${created.nomorDokumen} (${created.fsLabel} -> ${created.tujuanWilayah})`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Create serah terima wilayah error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan serah terima FS ke Wilayah." },
      { status: 500 }
    );
  }
}
