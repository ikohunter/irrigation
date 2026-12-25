import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAdmin, logActivity } from "@/lib/rbac";

const irrigatorSchema = z.object({
  kodeUnit: z.string().min(2).max(50),
  namaUnit: z.string().max(100).optional(),
  merek: z.string().max(80).optional().nullable(),
  tipe: z.string().min(1).max(80),
  tahunPerolehan: z.coerce.number().int().min(1980).max(2100).optional().nullable(),
  panjangPe: z.string().max(40).optional().nullable(),
  kecepatanMaksimal: z.string().max(40).optional().nullable(),
  grade: z.string().max(20).optional().nullable(),
  pressureGauge: z.string().max(30).optional().nullable(),
  speedController: z.string().max(30).optional().nullable(),
  spesifikasi: z.string().max(1000).optional().nullable(),
  wilayahId: z.coerce.number().int().positive(),
  lokasiOperasional: z.string().max(150).optional().nullable(),
  kondisi: z.string().min(2).max(40).default("Ready"),
  statusPenggunaan: z.string().min(2).max(40).optional(),
  fotoUrl: z.string().max(255).optional().nullable(),
  catatan: z.string().max(1000).optional().nullable(),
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
  const kondisi = searchParams.get("kondisi");
  const tipe = searchParams.get("tipe");
  const grade = searchParams.get("grade");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(1000, Math.max(1, Number(searchParams.get("limit") || 15)));

  const where = {
    deletedAt: null,
    ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
    ...(kondisi ? { kondisi } : {}),
    ...(tipe ? { tipe } : {}),
    ...(grade ? { grade } : {}),
    ...(search
      ? {
          OR: [
            { kodeUnit: { contains: search } },
            { tipe: { contains: search } },
            { lokasiOperasional: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.irrigator.count({ where }),
    prisma.irrigator.findMany({
      where,
      include: { wilayah: { select: { id: true, kode: true, nama: true } } },
      orderBy: [{ tipe: "asc" }, { kodeUnit: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = irrigatorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data irrigator tidak valid." },
        { status: 400 }
      );
    }

    const exists = await prisma.irrigator.findUnique({
      where: { kodeUnit: parsed.data.kodeUnit },
    });
    if (exists && !exists.deletedAt) {
      return NextResponse.json(
        { error: `Kode irrigator ${parsed.data.kodeUnit} sudah terdaftar.` },
        { status: 409 }
      );
    }

    const created = await prisma.irrigator.create({
      data: {
        ...parsed.data,
        namaUnit: parsed.data.namaUnit || `${parsed.data.tipe} - ${parsed.data.kodeUnit}`,
        statusPenggunaan: parsed.data.statusPenggunaan || parsed.data.kondisi,
      },
      include: { wilayah: { select: { id: true, kode: true, nama: true } } },
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Irrigator",
      entityId: created.id,
      details: `Menambahkan irrigator ${created.kodeUnit} (${created.tipe})`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Create irrigator error:", err);
    return NextResponse.json({ error: "Gagal menyimpan data irrigator." }, { status: 500 });
  }
}
