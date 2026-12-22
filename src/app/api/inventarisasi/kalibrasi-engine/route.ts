import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth, requireAreaAccess, logActivity } from "@/lib/rbac";

const optNum = z.coerce.number().nonnegative().optional().nullable();

const kalibrasiEngineSchema = z.object({
  tanggalKalibrasi: z.string().min(4),
  engineId: z.coerce.number().int().positive(),
  wilayahId: z.coerce.number().int().positive(),
  irrigatorId: z.coerce.number().int().positive().optional().nullable(),
  sumberAir: z.string().max(40).optional().nullable(),
  lokasiSumberAir: z.string().max(120).optional().nullable(),
  jumlahPipa: z.coerce.number().int().nonnegative().optional().nullable(),
  pipaPeMeter: optNum,
  kedalamanSumur: optNum,
  jarakEngIrigator: optNum,
  jarakIrigatorGun: optNum,
  putaranEngineRpm: z.coerce.number().int().nonnegative().optional().nullable(),
  speckPompa: z.string().max(80).optional().nullable(),
  tekananHoseBar: optNum,
  pressureNozzle: optNum,
  ukuranNozzleInch: z.string().max(30).optional().nullable(),
  lebarKiri: optNum,
  lebarKanan: optNum,
  flowMeter: z.string().max(60).optional().nullable(),
  awal1: optNum,
  akhir1: optNum,
  waktu1: optNum,
  waktuTempuh1: optNum,
  awal2: optNum,
  akhir2: optNum,
  waktu2: optNum,
  waktuTempuh2: optNum,
  awal3: optNum,
  akhir3: optNum,
  waktu3: optNum,
  waktuTempuh3: optNum,
  solarPerJam: optNum,
});

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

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

  const data = await prisma.kalibrasiEngine.findMany({
    where: {
      deletedAt: null,
      ...(effectiveWilayahId ? { wilayahId: effectiveWilayahId } : {}),
      ...(search
        ? {
            OR: [
              { engine: { kodeUnit: { contains: search } } },
              { lokasiSumberAir: { contains: search } },
              { username: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      engine: {
        select: {
          id: true,
          kodeUnit: true,
          tipe: true,
          merek: true,
          tahunPerolehan: true,
          sumberAir: true,
        },
      },
      irrigator: {
        select: { id: true, kodeUnit: true, tipe: true, panjangPe: true },
      },
      wilayah: { select: { id: true, kode: true, nama: true } },
    },
    orderBy: [{ tanggalKalibrasi: "desc" }, { id: "desc" }],
    take: 200,
  });

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = kalibrasiEngineSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data kalibrasi engine tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const areaErr = requireAreaAccess(user, d.wilayahId);
    if (areaErr) return areaErr;

    // Hitung otomatis metrik kalibrasi dari percobaan 1, 2, 3
    const volumes: number[] = [];
    if (d.awal1 != null && d.akhir1 != null && d.akhir1 >= d.awal1) volumes.push(d.akhir1 - d.awal1);
    if (d.awal2 != null && d.akhir2 != null && d.akhir2 >= d.awal2) volumes.push(d.akhir2 - d.awal2);
    if (d.awal3 != null && d.akhir3 != null && d.akhir3 >= d.awal3) volumes.push(d.akhir3 - d.awal3);

    const waktus = [d.waktu1, d.waktu2, d.waktu3].filter((v): v is number => v != null && v > 0);
    const temps = [d.waktuTempuh1, d.waktuTempuh2, d.waktuTempuh3].filter(
      (v): v is number => v != null && v > 0
    );

    const rerataVolume = avg(volumes);
    const rerataWaktu = avg(waktus);
    const rerataWaktuTempuh = avg(temps);

    const detikPerM3 =
      rerataVolume && rerataVolume > 0 && rerataWaktu ? rerataWaktu / rerataVolume : null;
    const debitAirM3Jam =
      rerataVolume && rerataWaktu && rerataWaktu > 0
        ? (rerataVolume / rerataWaktu) * 3600
        : null;
    const kecepatanPeMJam =
      rerataWaktuTempuh && rerataWaktuTempuh > 0 ? 3600 / rerataWaktuTempuh : null;
    const lamaSiramJam =
      kecepatanPeMJam && kecepatanPeMJam > 0 ? 139 / kecepatanPeMJam : null;
    const volumeSiramM3 =
      debitAirM3Jam && lamaSiramJam ? debitAirM3Jam * lamaSiramJam : null;
    const tebalSiramMm = volumeSiramM3 != null ? volumeSiramM3 / 10 : null;

    const round2 = (v: number | null) => (v != null ? Math.round(v * 100) / 100 : null);

    const created = await prisma.$transaction(async (tx) => {
      const rec = await tx.kalibrasiEngine.create({
        data: {
          ...d,
          tanggalKalibrasi: new Date(d.tanggalKalibrasi),
          rerataVolume: round2(rerataVolume),
          rerataWaktu: round2(rerataWaktu),
          detikPerM3: round2(detikPerM3),
          rerataWaktuTempuh: round2(rerataWaktuTempuh),
          debitAirM3Jam: round2(debitAirM3Jam),
          kecepatanPeMJam: round2(kecepatanPeMJam),
          lamaSiramJam: round2(lamaSiramJam),
          volumeSiramM3: round2(volumeSiramM3),
          tebalSiramMm: round2(tebalSiramMm),
          username: user.username,
        },
        include: {
          engine: {
            select: {
              id: true,
              kodeUnit: true,
              tipe: true,
              merek: true,
              tahunPerolehan: true,
              sumberAir: true,
            },
          },
          irrigator: {
            select: { id: true, kodeUnit: true, tipe: true, panjangPe: true },
          },
          wilayah: { select: { id: true, kode: true, nama: true } },
        },
      });

      // Sinkronkan status kalibrasi Engine menjadi "Sudah"
      await tx.engine.update({
        where: { id: d.engineId },
        data: { kalibrasi: "Sudah" },
      });

      return rec;
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Kalibrasi Engine",
      entityId: created.id,
      details: `Kalibrasi ${created.engine.kodeUnit}: Debit ${created.debitAirM3Jam ?? 0} m3/jam, Kecepatan PE ${created.kecepatanPeMJam ?? 0} m/jam`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("Kalibrasi engine error:", err);
    return NextResponse.json({ error: "Gagal menyimpan kalibrasi engine." }, { status: 500 });
  }
}
