import type { Prisma } from "@prisma/client";

type PipeBucket = "good" | "average" | "poor" | "reject";

function resolveBucket(kondisi?: string | null): PipeBucket {
  const k = (kondisi || "").trim().toLowerCase();
  if (k === "average" || k === "cukup") return "average";
  if (k === "poor" || k === "kurang") return "poor";
  if (k === "reject" || k === "rusak") return "reject";
  return "good";
}

/**
 * Memindahkan stok pipa antar wilayah di dalam transaksi Prisma,
 * sekaligus memperbarui bucket kondisi (good/average/poor/reject) & stok total
 * pada data utama Pipa agar tersinkronisasi dengan tabel Pipa & Dashboard.
 */
export async function transferPipaStock(
  tx: Prisma.TransactionClient,
  params: {
    pipaId: number;
    wilayahAsalId: number;
    wilayahTujuanId: number;
    jumlah: number;
    kondisiPipa?: string | null;
  }
) {
  const { pipaId, wilayahAsalId, wilayahTujuanId, jumlah, kondisiPipa } = params;

  const sourcePipe = await tx.pipa.findUnique({ where: { id: pipaId } });
  if (!sourcePipe || sourcePipe.deletedAt) {
    throw new Error("Data pipa sumber tidak ditemukan.");
  }

  const bucketSum =
    sourcePipe.good + sourcePipe.average + sourcePipe.poor + sourcePipe.reject;
  const availableTotal = bucketSum > 0 ? bucketSum : sourcePipe.stok;

  if (availableTotal < jumlah) {
    throw new Error(
      `Stok pipa ${sourcePipe.kodePipa} tidak mencukupi (tersedia: ${availableTotal} ${sourcePipe.satuan}).`
    );
  }

  const targetBucket = resolveBucket(kondisiPipa);
  const nextBuckets: Record<PipeBucket, number> = {
    good: sourcePipe.good,
    average: sourcePipe.average,
    poor: sourcePipe.poor,
    reject: sourcePipe.reject,
  };

  if (bucketSum > 0) {
    let remaining = jumlah;
    const order: PipeBucket[] = [
      targetBucket,
      ...(["good", "average", "poor", "reject"] as PipeBucket[]).filter(
        (b) => b !== targetBucket
      ),
    ];
    for (const b of order) {
      if (remaining <= 0) break;
      const take = Math.min(nextBuckets[b], remaining);
      nextBuckets[b] -= take;
      remaining -= take;
    }
  }

  const nextSourceStok = Math.max(0, availableTotal - jumlah);
  await tx.pipa.update({
    where: { id: sourcePipe.id },
    data: {
      good: nextBuckets.good,
      average: nextBuckets.average,
      poor: nextBuckets.poor,
      reject: nextBuckets.reject,
      stok: nextSourceStok,
    },
  });

  const existingDest = await tx.pipa.findFirst({
    where: {
      wilayahId: wilayahTujuanId,
      jenisPipa: sourcePipe.jenisPipa,
      diameter: sourcePipe.diameter,
      deletedAt: null,
    },
  });

  if (existingDest) {
    const destBuckets: Record<PipeBucket, number> = {
      good: existingDest.good,
      average: existingDest.average,
      poor: existingDest.poor,
      reject: existingDest.reject,
    };
    destBuckets[targetBucket] += jumlah;
    const destTotal =
      destBuckets.good + destBuckets.average + destBuckets.poor + destBuckets.reject;

    await tx.pipa.update({
      where: { id: existingDest.id },
      data: {
        good: destBuckets.good,
        average: destBuckets.average,
        poor: destBuckets.poor,
        reject: destBuckets.reject,
        stok: destTotal > 0 ? destTotal : existingDest.stok + jumlah,
      },
    });
  } else {
    await tx.pipa.create({
      data: {
        kodePipa: `${sourcePipe.kodePipa}-W${wilayahTujuanId}-${Date.now().toString().slice(-3)}`,
        jenisPipa: sourcePipe.jenisPipa,
        diameter: sourcePipe.diameter,
        panjangMeter: sourcePipe.panjangMeter,
        stok: jumlah,
        good: targetBucket === "good" ? jumlah : 0,
        average: targetBucket === "average" ? jumlah : 0,
        poor: targetBucket === "poor" ? jumlah : 0,
        reject: targetBucket === "reject" ? jumlah : 0,
        satuan: sourcePipe.satuan,
        wilayahId: wilayahTujuanId,
        kondisi: kondisiPipa || "Good",
        lokasiPenyimpanan: `Pindahan dari Wilayah ID ${wilayahAsalId}`,
      },
    });
  }
}
