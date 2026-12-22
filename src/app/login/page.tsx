"use client";

import React, { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Sun,
  Moon,
} from "lucide-react";
import { GgfLogo } from "@/components/brand/GgfLogo";
import { GgfSplashLoader } from "@/components/brand/GgfSplashLoader";
import { useTheme } from "@/components/providers/AppProviders";

export default function LoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError("Masukkan username/email dan kata sandi.");
      return;
    }

    setLoading(true);
    try {
      const res = await signIn("credentials", {
        identifier: identifier.trim(),
        password,
        redirect: false,
      });

      if (res?.error) {
        setError(res.error);
        setLoading(false);
      } else if (res?.ok) {
        setRedirecting(true);
        const params = new URLSearchParams(window.location.search);
        const callbackUrl = params.get("callbackUrl") || "/dashboard";
        setTimeout(() => {
          router.push(callbackUrl.startsWith("/") ? callbackUrl : "/dashboard");
          router.refresh();
        }, 700);
      }
    } catch {
      setError("Terjadi kesalahan koneksi saat mencoba masuk.");
      setLoading(false);
    }
  };

  const quickFill = (u: string, p: string) => {
    setIdentifier(u);
    setPassword(p);
    setError(null);
  };

  return (
    <>
      {redirecting && (
        <GgfSplashLoader
          forceShow={true}
          message="Autentikasi berhasil. Memasuki Portal..."
        />
      )}

      <div className="min-h-screen bg-[#0D1A12] flex flex-col justify-center items-center px-4 py-5 sm:px-6 lg:px-8 relative overflow-hidden">
        <img
          src="/images/login-bg.jpg"
          alt="Area Perkebunan GGF Estate PG 1"
          className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
        />
        <div className="absolute inset-0 bg-[#0B1610]/30" />

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
          aria-label={theme === "dark" ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
          className="fixed top-3.5 right-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#E3EBE3] bg-white hover:bg-[#E8F5E9] px-3 py-1.5 text-xs font-semibold text-[#26352A] shadow-sm transition cursor-pointer"
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-3.5 w-3.5 text-[#FFE477]" />
              <span className="hidden sm:inline">Mode Terang</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#737D75]" />
              <span className="hidden sm:inline">Mode Gelap</span>
            </>
          )}
        </button>

        <div className="relative z-10 w-full max-w-4xl rounded-2xl border border-white/25 shadow-[0_16px_48px_rgba(0,0,0,0.32)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Panel Kiri: Efek Kaca Gelap Tembus (tanpa shadow putih pada logo) */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#09140D]/50 backdrop-blur-[4px] border-r border-white/25 p-7 text-white relative">
            <div>
              <div className="mb-5">
                <GgfLogo height={46} />
              </div>

              <span className="inline-flex items-center rounded-full bg-black/25 border border-white/30 px-2.5 py-0.5 text-[11px] font-semibold text-white mb-3 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                Estate Plantation Group 1 &bull; GGP
              </span>

              <h1 className="text-2xl font-bold text-white leading-snug drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]">
                Portal Dashboard Irigasi
              </h1>
              <p className="mt-2.5 text-xs text-white leading-relaxed drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
                Sistem informasi terpadu untuk inventarisasi aset irigasi,
                kesiapan unit, dan inspeksi lapangan Estate PG 1.
              </p>

              <div className="mt-6 space-y-2.5">
                {[
                  "Inventarisasi Engine, Irrigator & Pipa",
                  "Inspeksi digital & kalibrasi laporan PDF",
                  "Kontrol otoritas Admin Master & Area",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2 text-xs text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#6EE7B7] shrink-0 mt-0.5" />
                    <span className="font-semibold">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-5 border-t border-white/25 flex items-center justify-between text-[11px] text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
              <span>Great Giant Pineapple</span>
              <span>Kijung &bull; Lakop &bull; Divisi 2</span>
            </div>
          </div>

          {/* Panel Kanan: Solid (Desktop) & Header Kaca khusus Android/Mobile */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            {/* Header Kaca khusus Mobile/Android (tanpa shadow putih pada logo) */}
            <div className="lg:hidden bg-[#09140D]/50 backdrop-blur-[4px] border-b border-white/25 px-5 pt-5 pb-4 flex flex-col items-center text-center text-white">
              <div className="h-1 w-12 rounded-full bg-[#1F8543] mb-3" />
              <div className="mb-2.5">
                <GgfLogo height={44} />
              </div>
              <h2 className="text-lg font-bold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)]">
                Masuk ke Sistem
              </h2>
              <p className="text-xs text-white/95 mt-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
                Gunakan akun otoritas Anda untuk menambah atau mengedit data.
              </p>
            </div>

            <div className="hidden lg:block h-1.5 w-full bg-[#1F8543]" />

            <div className="bg-white p-5 sm:p-7 lg:p-8 flex-1 flex flex-col justify-center">
              {/* Judul khusus Desktop */}
              <div className="hidden lg:flex flex-col items-start text-left mb-5">
                <h2 className="text-xl font-bold text-[#26352A]">
                  Masuk ke Sistem
                </h2>
                <p className="text-xs text-[#737D75] mt-1">
                  Gunakan akun otoritas Anda untuk menambah atau mengedit data.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-medium text-red-700"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="identifier"
                    className="block text-xs font-semibold text-[#26352A] mb-1"
                  >
                    Username atau Email
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="admin / lakop / kijung / divisi2"
                      className="w-full rounded-xl border border-[#E3EBE3] bg-[#F6FAF6]/50 pl-9 pr-3.5 py-2 text-sm text-[#26352A] placeholder:text-[#737D75]/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B7A3D]/25 focus:border-[#1B7A3D] transition"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold text-[#26352A] mb-1"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full rounded-xl border border-[#E3EBE3] bg-[#F6FAF6]/50 pl-9 pr-9 py-2 text-sm text-[#26352A] placeholder:text-[#737D75]/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B7A3D]/25 focus:border-[#1B7A3D] transition"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737D75] hover:text-[#26352A] cursor-pointer"
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B7A3D] hover:bg-[#145E2E] disabled:opacity-60 text-white font-semibold text-sm py-2.5 px-4 transition cursor-pointer"
                >
                  <span>{loading ? "Memverifikasi..." : "Masuk ke Portal"}</span>
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </button>

                <div>
                  <Link
                    href="/dashboard"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E3EBE3] bg-[#F6FAF6] hover:bg-[#E8F5E9] hover:border-[#1F8543]/35 text-xs font-semibold text-[#26352A] py-2.5 px-4 transition"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 text-[#1B7A3D]" />
                    <span>Kembali ke Portal (Lihat Data Tanpa Login)</span>
                  </Link>
                </div>
              </form>

              {/* 4 Otoritas Quick Select */}
              <div className="mt-5 pt-4 border-t border-[#E3EBE3]">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#737D75] mb-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#1B7A3D]" />
                  <span>4 Otoritas Sistem (Klik untuk isi cepat)</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#737D75]">
                  {[
                    { title: "Admin Master", u: "admin", p: "AdminGGP2026!" },
                    { title: "User Lakop", u: "lakop", p: "LakopGGP2026!" },
                    { title: "User Kijung", u: "kijung", p: "KijungGGP2026!" },
                    { title: "User Divisi 2", u: "divisi2", p: "Divisi2GGP2026!" },
                  ].map((acc) => (
                    <button
                      key={acc.u}
                      type="button"
                      onClick={() => quickFill(acc.u, acc.p)}
                      className="text-left rounded-lg bg-[#F6FAF6] hover:bg-[#E8F5E9] px-2.5 py-1.5 border border-[#E3EBE3] hover:border-[#1F8543]/40 transition cursor-pointer"
                    >
                      <p className="font-semibold text-[#26352A]">{acc.title}</p>
                      <p>
                        User: <code className="text-[#145E2E]">{acc.u}</code>
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-center text-[11px] text-white/90 drop-shadow-xs mt-3.5">
          &copy; {new Date().getFullYear()} Great Giant Pineapple &ndash; Estate Plantation Group 1
        </p>
      </div>
    </>
  );
}
