import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const detailItemSchema = z.object({
  kategoriUnit: z.enum(["Engine", "Irrigator", "Pipa", "Aset"]),
  referensiId: z.coerce.number().int().positive().optional().nullable(),
  kodeUnit: z.string().min(1).max(60),
  namaAset: z.string().min(1).max(150),
  kondisiSaatSerah: z.string().min(1).max(50),
  jumlah: z.coerce.number().int().positive().default(1),
  catatan: z.string().max(500).optional().nullable(),
});

const serahTerimaSchema = z.object({
  tanggal: z.string().min(4),
  jenisAset: z.string().min(2).max(40),
  wilayahAsalId: z.coerce.number().int().positive(),
  wilayahTujuanId: z.coerce.number().int().positive(),
  pihakMenyerahkan: z.string().min(2).max(100),
  pihakMenerima: z.string().min(2).max(100),
  keterangan: z.string().max(1000).optional().nullable(),
  details: z.array(detailItemSchema).min(1),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const wilayahId = searchParams.get("wilayahId");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 10)));

  const where = {
    deletedAt: null,
    ...(wilayahId
      ? {
          OR: [
            { wilayahAsalId: Number(wilayahId) },
            { wilayahTujuanId: Number(wilayahId) },
          ],
        }
      : {}),
    ...(search
      ? {
          OR: [
            { nomorDokumen: { contains: search } },
            { pihakMenyerahkan: { contains: search } },
            { pihakMenerima: { contains: search } },
            { jenisAset: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.serahTerima.count({ where }),
    prisma.serahTerima.findMany({
      where,
      include: {
        wilayahAsal: { select: { id: true, kode: true, nama: true } },
        wilayahTujuan: { select: { id: true, kode: true, nama: true } },
        details: true,
      },
      orderBy: { tanggal: "desc" },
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
    const parsed = serahTerimaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data serah terima tidak valid." },
        { status: 400 }
      );
    }

    const areaErr = requireAreaAccess(user, parsed.data.wilayahAsalId);
    if (areaErr) return areaErr;

    const { details, ...header } = parsed.data;
    const nomorDokumen = `ST-PG1-${Date.now().toString().slice(-6)}`;

    const created = await prisma.$transaction(async (tx) => {
      const doc = await tx.serahTerima.create({
        data: {
          nomorDokumen,
          tanggal: new Date(header.tanggal),
          jenisAset: header.jenisAset,
          wilayahAsalId: header.wilayahAsalId,
          wilayahTujuanId: header.wilayahTujuanId,
          pihakMenyerahkan: header.pihakMenyerahkan,
          pihakMenerima: header.pihakMenerima,
          keterangan: header.keterangan,
          createdById: user.id,
          details: {
            create: details,
          },
        },
        include: {
          wilayahAsal: { select: { id: true, kode: true, nama: true } },
          wilayahTujuan: { select: { id: true, kode: true, nama: true } },
          details: true,
        },
      });

      // Integrasi otomatis: perbarui wilayah unit / stok pipa pada inventarisasi
      for (const item of details) {
        if (item.kategoriUnit === "Engine" && item.referensiId) {
          await tx.engine.update({
            where: { id: item.referensiId },
            data: { wilayahId: header.wilayahTujuanId },
          });
        } else if (item.kategoriUnit === "Irrigator" && item.referensiId) {
          await tx.irrigator.update({
            where: { id: item.referensiId },
            data: { wilayahId: header.wilayahTujuanId },
          });
        } else if (item.kategoriUnit === "Pipa" && item.referensiId) {
          const sourcePipe = await tx.pipa.findUnique({ where: { id: item.referensiId } });
          if (!sourcePipe || sourcePipe.deletedAt) {
            throw new Error("Data pipa tidak ditemukan.");
          }
          if (sourcePipe.stok < item.jumlah) {
            throw new Error(
              `Stok pipa ${sourcePipe.kodePipa} tidak mencukupi (tersedia: ${sourcePipe.stok} ${sourcePipe.satuan}).`
            );
          }
          await tx.pipa.update({
            where: { id: sourcePipe.id },
            data: { stok: sourcePipe.stok - item.jumlah },
          });

          const existingDest = await tx.pipa.findFirst({
            where: {
              wilayahId: header.wilayahTujuanId,
              jenisPipa: sourcePipe.jenisPipa,
              deletedAt: null,
            },
          });
          if (existingDest) {
            await tx.pipa.update({
              where: { id: existingDest.id },
              data: { stok: existingDest.stok + item.jumlah },
            });
          } else {
            await tx.pipa.create({
              data: {
                kodePipa: `${sourcePipe.kodePipa}-W${header.wilayahTujuanId}`,
                jenisPipa: sourcePipe.jenisPipa,
                diameter: sourcePipe.diameter,
                satuan: sourcePipe.satuan,
                stok: item.jumlah,
                good: item.kondisiSaatSerah === "Good" || item.kondisiSaatSerah === "Baik" ? item.jumlah : 0,
                average: item.kondisiSaatSerah === "Average" ? item.jumlah : 0,
                poor: item.kondisiSaatSerah === "Poor" ? item.jumlah : 0,
                wilayahId: header.wilayahTujuanId,
                kondisi: item.kondisiSaatSerah,
              },
            });
          }
        }
      }

      return doc;
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Serah Terima",
      entityId: created.id,
      details: `Membuat dokumen serah terima ${created.nomorDokumen} (${created.jenisAset})`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Serah terima error:", err);
    return NextResponse.json({ error: "Gagal memproses serah terima." }, { status: 500 });
  }
}
