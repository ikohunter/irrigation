import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logActivity } from "@/lib/rbac";

const createUserSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email().max(100),
  name: z.string().min(2).max(100),
  password: z.string().min(6).max(100),
  jabatan: z.string().max(100).optional().nullable(),
  roleName: z.enum(["ADMIN", "USER"]),
  wilayahId: z.coerce.number().int().positive().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      username: true,
      email: true,
      name: true,
      jabatan: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      role: { select: { id: true, name: true } },
      wilayah: { select: { id: true, kode: true, nama: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ data: users });
}

export async function POST(req: NextRequest) {
  const { user: adminUser, errorResponse } = await requireAdmin();
  if (errorResponse || !adminUser) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pengguna tidak valid." },
        { status: 400 }
      );
    }

    const role = await prisma.role.findUnique({ where: { name: parsed.data.roleName } });
    if (!role) {
      return NextResponse.json({ error: "Role tidak ditemukan." }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const created = await prisma.user.create({
      data: {
        username: parsed.data.username,
        email: parsed.data.email,
        name: parsed.data.name,
        passwordHash,
        jabatan: parsed.data.jabatan,
        roleId: role.id,
        wilayahId: parsed.data.wilayahId ?? null,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        jabatan: true,
        isActive: true,
        role: { select: { id: true, name: true } },
        wilayah: { select: { id: true, kode: true, nama: true } },
      },
    });

    await logActivity({
      userId: adminUser.id,
      action: "CREATE",
      module: "Manajemen Pengguna",
      entityId: created.id,
      details: `Membuat akun ${created.username} (${created.role.name})`,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal membuat pengguna.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
