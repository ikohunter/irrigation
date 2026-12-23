import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Kredensial Karyawan GGP",
      credentials: {
        identifier: { label: "Username atau Email", type: "text" },
        password: { label: "Kata Sandi", type: "password" },
      },
      async authorize(credentials) {
        const identifier = credentials?.identifier?.trim();
        const password = credentials?.password;

        if (!identifier || !password) {
          throw new Error("Username/email dan kata sandi wajib diisi.");
        }

        let user;
        try {
          user = await prisma.user.findFirst({
            where: {
              OR: [{ username: identifier }, { email: identifier }],
              deletedAt: null,
            },
            include: {
              role: true,
              wilayah: true,
            },
          });
        } catch (err) {
          console.error("Auth DB error:", err);
          throw new Error(
            "Tidak dapat terhubung ke database Supabase. Periksa koneksi internet atau konfigurasi DATABASE_URL."
          );
        }

        if (!user || !user.isActive) {
          throw new Error("Akun tidak ditemukan atau sedang dinonaktifkan.");
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          throw new Error("Username/email atau kata sandi salah.");
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        await prisma.activityLog.create({
          data: {
            userId: user.id,
            action: "LOGIN",
            module: "Auth",
            entityId: String(user.id),
            details: `Pengguna ${user.username} (${user.role.name}) berhasil login.`,
          },
        });

        return {
          id: user.id,
          username: user.username,
          email: user.email,
          name: user.name,
          role: (user.role.name === "ADMIN" ? "ADMIN" : "USER") as "ADMIN" | "USER",
          jabatan: user.jabatan,
          wilayahId: user.wilayahId,
          wilayahKode: user.wilayah?.kode ?? null,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = Number(user.id);
        token.username = user.username;
        token.role = user.role;
        token.jabatan = user.jabatan;
        token.wilayahId = user.wilayahId;
        token.wilayahKode = user.wilayahKode;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.username = token.username;
        session.user.role = token.role;
        session.user.jabatan = token.jabatan;
        session.user.wilayahId = token.wilayahId;
        session.user.wilayahKode = token.wilayahKode;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
