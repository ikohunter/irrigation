import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logActivity } from "@/lib/rbac";

const wilayahSchema = z.object({
  kode: z.string().min(2).max(30),
  nama: z.string().min(2).max(100),
  estate: z.string().min(2).max(80).default("Estate PG 1"),
  luasHa: z.coerce.number().nonnegative().optional().nullable(),
  keterangan: z.string().max(500).optional().nullable(),
});

export async function GET() {
  const data = await prisma.wilayah.findMany({
    where: { deletedAt: null },
    orderBy: { kode: "asc" },
  });

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = wilayahSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data wilayah tidak valid." },
        { status: 400 }
      );
    }

    const created = await prisma.wilayah.create({
      data: parsed.data,
    });

    await logActivity({
      userId: user.id,
      action: "CREATE",
      module: "Wilayah",
      entityId: created.id,
      details: `Menambahkan wilayah ${created.kode} - ${created.nama}`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menyimpan wilayah.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
