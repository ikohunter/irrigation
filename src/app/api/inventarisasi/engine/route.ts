import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAdmin, logActivity } from "@/lib/rbac";

const engineSchema = z.object({
  kodeUnit: z.string().min(2).max(50),
  nomorIdentitas: z.string().max(80).optional().nullable(),
  merek: z.string().min(1).max(80).optional(),
  tipe: z.string().min(1).max(80),
  nomorSeri: z.string().max(100).optional().nullable(),
  dayaHp: z.coerce.number().nonnegative().optional().nullable(),
  tahunPerolehan: z.coerce.number().int().min(1980).max(2100).optional().nullable(),
  sumberAir: z.string().max(40).optional().nullable(),
  kalibrasi: z.string().max(20).optional().nullable(),
  kapasitasTangki: z.coerce.number().nonnegative().optional().nullable(),
  grade: z.string().max(20).optional().nullable(),
  rpm: z.string().max(30).optional().nullable(),
  hm: z.string().max(30).optional().nullable(),
  thermalIndicator: z.string().max(30).optional().nullable(),
  ampereCharge: z.string().max(30).optional().nullable(),
  wilayahId: z.coerce.number().int().positive(),
  kondisi: z.string().min(2).max(40).default("Ready"),
  statusKetersediaan: z.string().min(2).max(40).optional(),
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
  const sumberAir = searchParams.get("sumberAir");
  const grade = searchParams.get("grade");
  const tipe = searchParams.get("tipe");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(1000, Math.max(1, Number(searchParams.get("limit") || 15)));

  const where = {
    deletedAt: null,
    ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
    ...(kondisi ? { kondisi } : {}),
    ...(sumberAir ? { sumberAir } : {}),
    ...(grade ? { grade } : {}),
    ...(tipe ? { tipe } : {}),
    ...(search
      ? {
          OR: [
            { kodeUnit: { contains: search } },
            { tipe: { contains: search } },
            { merek: { contains: search } },
            { catatan: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.engine.count({ where }),
    prisma.engine.findMany({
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
    const parsed = engineSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data engine tidak valid." },
        { status: 400 }
      );
    }

    const exists = await prisma.engine.findUnique({
      where: { kodeUnit: parsed.data.kodeUnit },
    });
    if (exists && !exists.deletedAt) {
      return NextResponse.json(
        { error: `Kode engine ${parsed.data.kodeUnit} sudah terdaftar.` },
        { status: 409 }
      );
    }

    const created = await prisma.engine.create({
      data: {
        ...parsed.data,
        merek: parsed.data.merek || parsed.data.tipe,
        statusKetersediaan: parsed.data.statusKetersediaan || parsed.data.kondisi,
      },
      include: { wilayah: { select: { id: true, kode: true, nama: true } } },
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Engine",
      entityId: created.id,
      details: `Menambahkan engine ${created.kodeUnit} (${created.tipe} - ${created.kondisi})`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Create engine error:", err);
    return NextResponse.json({ error: "Gagal menyimpan data engine." }, { status: 500 });
  }
}
