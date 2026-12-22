import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const perbaikanSchema = z.object({
  tanggal: z.string().min(4),
  kategoriUnit: z.enum(["Engine", "Irrigator"]),
  engineId: z.coerce.number().int().positive().optional().nullable(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  wilayahId: z.coerce.number().int().positive(),
  jenisPerawatan: z.string().min(2).max(150),
  sparepart: z.string().max(1000).optional().nullable(),
  tanggalPengerjaan: z.string().optional().nullable(),
  downtime: z.enum(["Ya", "Tidak"]).default("Tidak"),
  status: z.enum(["Proses Perbaikan", "Selesai"]).default("Proses Perbaikan"),
  deskripsi: z.string().max(1000).optional().nullable(),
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
  const status = searchParams.get("status");
  const kategoriUnit = searchParams.get("kategoriUnit");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") || 20)));

  const where = {
    deletedAt: null,
    ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
    ...(status ? { status } : {}),
    ...(kategoriUnit ? { kategoriUnit } : {}),
    ...(search
      ? {
          OR: [
            { jenisPerawatan: { contains: search } },
            { sparepart: { contains: search } },
            { username: { contains: search } },
            { engine: { kodeUnit: { contains: search } } },
            { irrigator: { kodeUnit: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.maintenance.count({ where }),
    prisma.maintenance.findMany({
      where,
      include: {
        wilayah: { select: { id: true, kode: true, nama: true } },
        engine: { select: { id: true, kodeUnit: true, tipe: true } },
        irrigator: { select: { id: true, kodeUnit: true, tipe: true } },
      },
      orderBy: [{ tanggal: "desc" }, { id: "desc" }],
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
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = perbaikanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data perbaikan tidak valid." },
        { status: 400 }
      );
    }

    const areaErr = requireAreaAccess(user, parsed.data.wilayahId);
    if (areaErr) return areaErr;

    const created = await prisma.$transaction(async (tx) => {
      const rec = await tx.maintenance.create({
        data: {
          tanggal: new Date(parsed.data.tanggal),
          username: user.username,
          kategoriUnit: parsed.data.kategoriUnit,
          engineId: parsed.data.kategoriUnit === "Engine" ? parsed.data.engineId : null,
          irrigatorId: parsed.data.kategoriUnit === "Irrigator" ? parsed.data.irrigatorId : null,
          wilayahId: parsed.data.wilayahId,
          jenisPerawatan: parsed.data.jenisPerawatan,
          sparepart: parsed.data.sparepart || null,
          tanggalPengerjaan: parsed.data.tanggalPengerjaan
            ? new Date(parsed.data.tanggalPengerjaan)
            : null,
          downtime: parsed.data.downtime,
          status: parsed.data.status,
          deskripsi: parsed.data.deskripsi || null,
          teknisi: user.name,
        },
        include: {
          wilayah: { select: { id: true, kode: true, nama: true } },
          engine: { select: { id: true, kodeUnit: true, tipe: true } },
          irrigator: { select: { id: true, kodeUnit: true, tipe: true } },
        },
      });

      // Sinkronkan kondisi unit di inventarisasi
      const nextKondisi = parsed.data.status === "Selesai" ? "Ready" : "Perbaikan";
      if (parsed.data.kategoriUnit === "Engine" && parsed.data.engineId) {
        await tx.engine.update({
          where: { id: parsed.data.engineId },
          data: { kondisi: nextKondisi, statusKetersediaan: nextKondisi },
        });
      } else if (parsed.data.kategoriUnit === "Irrigator" && parsed.data.irrigatorId) {
        await tx.irrigator.update({
          where: { id: parsed.data.irrigatorId },
          data: { kondisi: nextKondisi, statusPenggunaan: nextKondisi },
        });
      }

      return rec;
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Data Perbaikan",
      entityId: created.id,
      details: `Mencatat perbaikan ${created.kategoriUnit} (${created.engine?.kodeUnit || created.irrigator?.kodeUnit || "-"}) - ${created.jenisPerawatan} [${created.status}]`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Create perbaikan error:", err);
    return NextResponse.json({ error: "Gagal menyimpan data perbaikan." }, { status: 500 });
  }
}
