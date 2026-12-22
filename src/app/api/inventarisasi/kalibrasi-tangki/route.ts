import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const tangkiSchema = z.object({
  engineId: z.coerce.number().int().positive(),
  panjangTangki: z.coerce.number().positive("Panjang tangki harus > 0"),
  lebarTangki: z.coerce.number().positive("Lebar tangki harus > 0"),
  tinggiTangki: z.coerce.number().positive("Tinggi tangki harus > 0"),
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

  const engines = await prisma.engine.findMany({
    where: {
      deletedAt: null,
      ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
      ...(search
        ? {
            OR: [
              { kodeUnit: { contains: search } },
              { tipe: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      wilayah: { select: { id: true, kode: true, nama: true } },
      kalibrasiTangki: true,
    },
    orderBy: [{ tipe: "asc" }, { kodeUnit: "asc" }],
  });

  const data = engines.map((e) => ({
    engineId: e.id,
    tipe: e.tipe,
    kodeUnit: e.kodeUnit,
    wilayahId: e.wilayahId,
    area: e.wilayah?.kode || "-",
    sumberAir: e.sumberAir || "-",
    panjangTangki: e.kalibrasiTangki ? Number(e.kalibrasiTangki.panjangTangki) : null,
    lebarTangki: e.kalibrasiTangki ? Number(e.kalibrasiTangki.lebarTangki) : null,
    tinggiTangki: e.kalibrasiTangki ? Number(e.kalibrasiTangki.tinggiTangki) : null,
    totalVolume: e.kalibrasiTangki
      ? Number(e.kalibrasiTangki.totalVolume)
      : e.kapasitasTangki
      ? Number(e.kapasitasTangki)
      : null,
    tanggalUpdate: e.kalibrasiTangki?.tanggalUpdate ?? null,
    username: e.kalibrasiTangki?.username ?? null,
  }));

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = tangkiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data kalibrasi tangki tidak valid." },
        { status: 400 }
      );
    }

    const engine = await prisma.engine.findUnique({ where: { id: parsed.data.engineId } });
    if (!engine || engine.deletedAt) {
      return NextResponse.json({ error: "Engine tidak ditemukan." }, { status: 404 });
    }

    const areaErr = requireAreaAccess(user, engine.wilayahId);
    if (areaErr) return areaErr;

    const totalVolume =
      Math.round(
        parsed.data.panjangTangki *
          parsed.data.lebarTangki *
          parsed.data.tinggiTangki *
          1000
      ) / 1000;

    const result = await prisma.$transaction(async (tx) => {
      const saved = await tx.kalibrasiTangki.upsert({
        where: { engineId: engine.id },
        update: {
          panjangTangki: parsed.data.panjangTangki,
          lebarTangki: parsed.data.lebarTangki,
          tinggiTangki: parsed.data.tinggiTangki,
          totalVolume,
          tanggalUpdate: new Date(),
          username: user.username,
        },
        create: {
          engineId: engine.id,
          panjangTangki: parsed.data.panjangTangki,
          lebarTangki: parsed.data.lebarTangki,
          tinggiTangki: parsed.data.tinggiTangki,
          totalVolume,
          tanggalUpdate: new Date(),
          username: user.username,
        },
      });

      await tx.engine.update({
        where: { id: engine.id },
        data: { kapasitasTangki: totalVolume },
      });

      return saved;
    });

    await logActivity({
      userId: user.id,
      action: "UPDATE",
      module: "Kalibrasi Tangki",
      entityId: engine.id,
      details: `Kalibrasi tangki ${engine.kodeUnit}: ${parsed.data.panjangTangki}x${parsed.data.lebarTangki}x${parsed.data.tinggiTangki} = ${totalVolume}`,
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err) {
    console.error("Kalibrasi tangki error:", err);
    return NextResponse.json({ error: "Gagal menyimpan kalibrasi tangki." }, { status: 500 });
  }
}
