import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdmin, logActivity } from "@/lib/rbac";

const patchSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  username: z.string().min(3).max(50).optional(),
  email: z.string().email().max(100).optional(),
  jabatan: z.string().max(100).optional().nullable(),
  roleName: z.enum(["ADMIN", "USER"]).optional(),
  wilayahId: z.coerce.number().int().positive().optional().nullable(),
  isActive: z.boolean().optional(),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(100).optional().or(z.literal("")),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user: adminUser, errorResponse } = await requireAdmin();
  if (errorResponse || !adminUser) return errorResponse!;

  const { id } = await context.params;
  const numId = Number(id);
  if (!numId) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pengguna tidak valid." },
        { status: 400 }
      );
    }

    const { password, roleName, wilayahId, ...rest } = parsed.data;

    let roleId: number | undefined;
    if (roleName) {
      const r = await prisma.role.findUnique({ where: { name: roleName } });
      if (!r) return NextResponse.json({ error: "Role tidak ditemukan." }, { status: 400 });
      roleId = r.id;
    }

    let passwordHash: string | undefined;
    if (password && password.trim().length > 0) {
      passwordHash = await bcrypt.hash(password, 12);
    }

    const updated = await prisma.user.update({
      where: { id: numId },
      data: {
        ...rest,
        ...(roleId !== undefined ? { roleId } : {}),
        ...(wilayahId !== undefined ? { wilayahId: roleName === "ADMIN" ? null : wilayahId } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        jabatan: true,
        isActive: true,
        role: { select: { name: true } },
        wilayah: { select: { id: true, kode: true, nama: true } },
      },
    });

    await logActivity({
      userId: adminUser.id,
      action: "UPDATE",
      module: "Manajemen Pengguna",
      entityId: updated.id,
      details: `Memperbarui akun ${updated.username} (nama: ${updated.name}, role: ${updated.role.name}, area: ${updated.wilayah?.kode || "Semua"}, aktif: ${updated.isActive}${passwordHash ? ", sandi diperbarui" : ""})`,
    });

    return NextResponse.json({ data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memperbarui pengguna.";
    if (msg.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "Username atau email sudah digunakan oleh akun lain." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
