import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const detailInspeksiSchema = z.object({
  itemPeriksa: z.string().min(2).max(120),
  status: z.enum(["Baik", "Perlu Perhatian", "Rusak"]),
  nilaiUkur: z.string().max(80).optional().nullable(),
  catatan: z.string().max(500).optional().nullable(),
});

const inspeksiSchema = z.object({
  tanggal: z.string().min(4),
  kategori: z.enum(["Engine", "Irrigator", "Sumber Air"]),
  wilayahId: z.coerce.number().int().positive(),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  sumberAirId: z.coerce.number().int().positive().optional().nullable(),
  hasilKeseluruhan: z.enum(["Layak", "Perlu Perhatian", "Tidak Layak"]),
  catatanKerusakan: z.string().max(1000).optional().nullable(),
  rekomendasi: z.string().max(1000).optional().nullable(),
  fotoUrl: z.string().max(255).optional().nullable(),
  jadwalBerikutnya: z.string().optional().nullable(),
  details: z.array(detailInspeksiSchema).min(1),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const kategori = searchParams.get("kategori");
  const wilayahId = searchParams.get("wilayahId");
  const hasil = searchParams.get("hasil");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 10)));

  const where = {
    deletedAt: null,
    ...(kategori ? { kategori } : {}),
    ...(wilayahId ? { wilayahId: Number(wilayahId) } : {}),
    ...(hasil ? { hasilKeseluruhan: hasil } : {}),
    ...(search
      ? {
          OR: [
            { nomorInspeksi: { contains: search } },
            { inspectorName: { contains: search } },
            { catatanKerusakan: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, data, byKategori, byHasil] = await Promise.all([
    prisma.inspeksi.count({ where }),
    prisma.inspeksi.findMany({
      where,
      include: {
        wilayah: { select: { id: true, kode: true, nama: true } },
        engine: { select: { id: true, kodeUnit: true, merek: true, tipe: true } },
        irrigator: { select: { id: true, kodeUnit: true, namaUnit: true } },
        sumberAir: { select: { id: true, kode: true, nama: true } },
        details: true,
      },
      orderBy: { tanggal: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.inspeksi.groupBy({
      by: ["kategori"],
      where: { deletedAt: null },
      _count: { id: true },
    }),
    prisma.inspeksi.groupBy({
      by: ["hasilKeseluruhan"],
      where: { deletedAt: null },
      _count: { id: true },
    }),
  ]);

  return NextResponse.json({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    charts: {
      byKategori: byKategori.map((k) => ({ name: k.kategori, value: k._count.id })),
      byHasil: byHasil.map((h) => ({ name: h.hasilKeseluruhan, value: h._count.id })),
    },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = inspeksiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data inspeksi tidak valid." },
        { status: 400 }
      );
    }

    const areaErr = requireAreaAccess(user, parsed.data.wilayahId);
    if (areaErr) return areaErr;

    const { details, jadwalBerikutnya, ...rest } = parsed.data;
    const nomorInspeksi = `INS-PG1-${Date.now().toString().slice(-6)}`;

    const created = await prisma.inspeksi.create({
      data: {
        ...rest,
        nomorInspeksi,
        tanggal: new Date(rest.tanggal),
        jadwalBerikutnya: jadwalBerikutnya ? new Date(jadwalBerikutnya) : null,
        inspectorId: user.id,
        inspectorName: user.name,
        details: {
          create: details,
        },
      },
      include: {
        wilayah: { select: { id: true, kode: true, nama: true } },
        engine: { select: { id: true, kodeUnit: true, merek: true } },
        irrigator: { select: { id: true, kodeUnit: true, namaUnit: true } },
        sumberAir: { select: { id: true, kode: true, nama: true } },
        details: true,
      },
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Inspeksi Irigasi",
      entityId: created.id,
      details: `Inspeksi ${created.kategori} (${created.nomorInspeksi}) - Hasil: ${created.hasilKeseluruhan}`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Create inspeksi error:", err);
    return NextResponse.json({ error: "Gagal menyimpan hasil inspeksi." }, { status: 500 });
  }
}
