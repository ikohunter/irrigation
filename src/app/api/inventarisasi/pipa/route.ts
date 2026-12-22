import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAdmin, logActivity } from "@/lib/rbac";

const pipaSchema = z.object({
  kodePipa: z.string().min(2).max(50),
  jenisPipa: z.string().min(2).max(80),
  diameter: z.string().max(50).default("Standard"),
  satuan: z.string().min(1).max(30).default("Btg"),
  good: z.coerce.number().int().nonnegative().default(0),
  average: z.coerce.number().int().nonnegative().default(0),
  poor: z.coerce.number().int().nonnegative().default(0),
  reject: z.coerce.number().int().nonnegative().default(0),
  wilayahId: z.coerce.number().int().positive(),
  lokasiPenyimpanan: z.string().max(150).optional().nullable(),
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
  const jenisPipa = searchParams.get("jenisPipa");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)));

  const where = {
    deletedAt: null,
    ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
    ...(jenisPipa ? { jenisPipa } : {}),
    ...(search
      ? {
          OR: [
            { kodePipa: { contains: search } },
            { jenisPipa: { contains: search } },
            { lokasiPenyimpanan: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.pipa.count({ where }),
    prisma.pipa.findMany({
      where,
      include: { wilayah: { select: { id: true, kode: true, nama: true } } },
      orderBy: [{ wilayahId: "asc" }, { jenisPipa: "asc" }],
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
    const parsed = pipaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pipa tidak valid." },
        { status: 400 }
      );
    }

    const dupPipe = await prisma.pipa.findFirst({
      where: {
        OR: [
          { kodePipa: parsed.data.kodePipa },
          { wilayahId: parsed.data.wilayahId, jenisPipa: parsed.data.jenisPipa },
        ],
        deletedAt: null,
      },
    });
    if (dupPipe) {
      return NextResponse.json(
        { error: `Data pipa ${parsed.data.jenisPipa} untuk area tersebut atau kode ${parsed.data.kodePipa} sudah ada (tidak boleh duplikat).` },
        { status: 409 }
      );
    }

    const stok =
      parsed.data.good +
      parsed.data.average +
      parsed.data.poor +
      parsed.data.reject;

    const created = await prisma.pipa.create({
      data: {
        ...parsed.data,
        stok,
        kondisi:
          parsed.data.good > 0
            ? "Good"
            : parsed.data.average > 0
            ? "Average"
            : "Poor",
      },
      include: { wilayah: { select: { id: true, kode: true, nama: true } } },
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Pipa",
      entityId: created.id,
      details: `Menambahkan pipa ${created.kodePipa} (${created.jenisPipa}, total: ${stok} ${created.satuan})`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Create pipa error:", err);
    return NextResponse.json({ error: "Gagal menyimpan data pipa." }, { status: 500 });
  }
}
