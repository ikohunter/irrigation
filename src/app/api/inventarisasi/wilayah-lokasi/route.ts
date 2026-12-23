import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAdmin, logActivity } from "@/lib/rbac";

const createSchema = z.object({
  wilayahId: z.coerce.number().int().positive(),
  kodeWilayah: z.string().min(1).max(30),
  kodeLokasi: z.string().min(2).max(120),
  namaLokasi: z.string().max(150).optional().nullable(),
});

export async function GET(req: NextRequest) {
  const sessionUser = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const wilayahId = searchParams.get("wilayahId");
  const search = searchParams.get("search")?.trim() || "";

  const effectiveWilayahId =
    sessionUser && sessionUser.role === "USER" && sessionUser.wilayahId
      ? sessionUser.wilayahId
      : wilayahId
      ? Number(wilayahId)
      : undefined;

  const data = await prisma.wilayahIrigasiFs.findMany({
    where: {
      deletedAt: null,
      ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
      ...(search
        ? {
            OR: [
              { kodeWilayah: { contains: search } },
              { kodeLokasi: { contains: search } },
              { namaLokasi: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      wilayah: { select: { id: true, kode: true, nama: true } },
    },
    orderBy: [{ wilayahId: "asc" }, { kodeWilayah: "asc" }, { kodeLokasi: "asc" }],
  });

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data lokasi wilayah tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const existing = await prisma.wilayahIrigasiFs.findUnique({
      where: {
        wilayahId_kodeLokasi: {
          wilayahId: d.wilayahId,
          kodeLokasi: d.kodeLokasi.trim(),
        },
      },
    });

    if (existing && !existing.deletedAt) {
      return NextResponse.json(
        { error: `Kode lokasi "${d.kodeLokasi}" sudah terdaftar pada FS tersebut.` },
        { status: 409 }
      );
    }

    const saved = existing
      ? await prisma.wilayahIrigasiFs.update({
          where: { id: existing.id },
          data: {
            kodeWilayah: d.kodeWilayah.trim(),
            namaLokasi: d.namaLokasi?.trim() || null,
            deletedAt: null,
          },
          include: { wilayah: { select: { id: true, kode: true, nama: true } } },
        })
      : await prisma.wilayahIrigasiFs.create({
          data: {
            wilayahId: d.wilayahId,
            kodeWilayah: d.kodeWilayah.trim(),
            kodeLokasi: d.kodeLokasi.trim(),
            namaLokasi: d.namaLokasi?.trim() || null,
          },
          include: { wilayah: { select: { id: true, kode: true, nama: true } } },
        });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Master Wilayah Lokasi FS",
      entityId: saved.id,
      details: `Menambahkan kode lokasi ${saved.kodeLokasi} untuk FS ${saved.wilayah.kode}`,
    });

    return NextResponse.json({ data: saved }, { status: 201 });
  } catch (err) {
    console.error("Create wilayah lokasi error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan kode lokasi wilayah." },
      { status: 500 }
    );
  }
}
