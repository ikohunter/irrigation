import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const detailSchema = z.object({
  pipaId: z.coerce.number().int().positive(),
  jumlah: z.coerce.number().int().positive(),
  kondisiPipa: z.string().min(2).max(40),
  catatan: z.string().max(500).optional().nullable(),
});

const movingPipaSchema = z.object({
  tanggal: z.string().min(4),
  wilayahAsalId: z.coerce.number().int().positive(),
  wilayahTujuanId: z.coerce.number().int().positive(),
  penanggungJawab: z.string().min(2).max(100),
  keterangan: z.string().max(1000).optional().nullable(),
  details: z.array(detailSchema).min(1),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 10)));

  const where = {
    deletedAt: null,
    ...(search
      ? {
          OR: [
            { nomorReferensi: { contains: search } },
            { penanggungJawab: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, data] = await Promise.all([
    prisma.movingPipa.count({ where }),
    prisma.movingPipa.findMany({
      where,
      include: {
        wilayahAsal: { select: { id: true, kode: true, nama: true } },
        wilayahTujuan: { select: { id: true, kode: true, nama: true } },
        details: {
          include: {
            pipa: { select: { id: true, kodePipa: true, jenisPipa: true, diameter: true } },
          },
        },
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
    const parsed = movingPipaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data moving pipa tidak valid." },
        { status: 400 }
      );
    }

    const areaErr = requireAreaAccess(user, parsed.data.wilayahAsalId);
    if (areaErr) return areaErr;

    const { details, ...header } = parsed.data;
    if (header.wilayahAsalId === header.wilayahTujuanId) {
      return NextResponse.json(
        { error: "Wilayah asal dan wilayah tujuan harus berbeda." },
        { status: 400 }
      );
    }

    const nomorReferensi = `MP-PG1-${Date.now().toString().slice(-6)}`;

    const created = await prisma.$transaction(async (tx) => {
      // Validasi dan kurangi stok pipa asal, tambah/buat stok di tujuan
      for (const item of details) {
        const sourcePipe = await tx.pipa.findUnique({ where: { id: item.pipaId } });
        if (!sourcePipe || sourcePipe.deletedAt) {
          throw new Error("Data pipa sumber tidak ditemukan.");
        }
        if (sourcePipe.stok < item.jumlah) {
          throw new Error(
            `Stok pipa ${sourcePipe.kodePipa} tidak mencukupi (tersedia: ${sourcePipe.stok}).`
          );
        }

        await tx.pipa.update({
          where: { id: sourcePipe.id },
          data: { stok: sourcePipe.stok - item.jumlah },
        });

        // Cari pipa sejenis di wilayah tujuan atau buat record stok tujuan
        const destKode = `${sourcePipe.kodePipa}-W${header.wilayahTujuanId}`;
        const existingDest = await tx.pipa.findFirst({
          where: {
            wilayahId: header.wilayahTujuanId,
            jenisPipa: sourcePipe.jenisPipa,
            diameter: sourcePipe.diameter,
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
              kodePipa: destKode,
              jenisPipa: sourcePipe.jenisPipa,
              diameter: sourcePipe.diameter,
              panjangMeter: sourcePipe.panjangMeter,
              stok: item.jumlah,
              satuan: sourcePipe.satuan,
              wilayahId: header.wilayahTujuanId,
              kondisi: item.kondisiPipa,
              lokasiPenyimpanan: `Pindahan dari Wilayah ID ${header.wilayahAsalId}`,
            },
          });
        }
      }

      return tx.movingPipa.create({
        data: {
          nomorReferensi,
          tanggal: new Date(header.tanggal),
          wilayahAsalId: header.wilayahAsalId,
          wilayahTujuanId: header.wilayahTujuanId,
          penanggungJawab: header.penanggungJawab,
          keterangan: header.keterangan,
          createdById: user.id,
          details: {
            create: details,
          },
        },
        include: {
          wilayahAsal: { select: { id: true, kode: true, nama: true } },
          wilayahTujuan: { select: { id: true, kode: true, nama: true } },
          details: {
            include: {
              pipa: { select: { id: true, kodePipa: true, jenisPipa: true, diameter: true } },
            },
          },
        },
      });
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Moving Pipa",
      entityId: created.id,
      details: `Memindahkan pipa (${created.nomorReferensi}) antar wilayah`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memproses perpindahan pipa.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
