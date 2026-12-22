import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function getSessionUser() {
  const session = await getServerSession(authOptions);
  return session?.user ?? null;
}

export async function requireAuth() {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Sesi tidak valid atau telah berakhir. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireAdmin() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse || !user) return { user: null, errorResponse };

  if (user.role !== "ADMIN") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Akses ditolak. Hanya Admin Master yang memiliki kewenangan ini." },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export function requireAreaAccess(
  user: { role: "ADMIN" | "USER"; wilayahId: number | null; wilayahKode?: string | null },
  targetWilayahId: number
) {
  if (user.role === "ADMIN") return null;

  if (!user.wilayahId || user.wilayahId !== targetWilayahId) {
    return NextResponse.json(
      {
        error: `Akses ditolak. Anda hanya berwenang mengelola data area ${
          user.wilayahKode || "yang ditugaskan"
        }.`,
      },
      { status: 403 }
    );
  }
  return null;
}

export async function logActivity(params: {
  userId?: number | null;
  action: "CREATE" | "UPDATE" | "DELETE" | "EXPORT" | "IMPORT" | "LOGIN";
  module: string;
  entityId?: string | number | null;
  details?: string;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        module: params.module,
        entityId: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
        details: params.details ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to write activity log:", err);
  }
}
