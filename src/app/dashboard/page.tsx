import React from "react";
import Link from "next/link";
import {
  Droplets,
  Fuel,
  Package,
  AlertTriangle,
  Wallet,
  ClipboardCheck,
  ArrowRight,
  Lock,
} from "lucide-react";
import { PORTAL_MENUS, type PortalMenuItem } from "@/lib/portal-menus";
import { PortalHeader } from "@/components/layout/PortalHeader";
import { GgfLogo } from "@/components/brand/GgfLogo";

function MenuIcon({ name }: { name: PortalMenuItem["iconName"] }) {
  const cls = "h-5 w-5 text-[#1F8543]";
  switch (name) {
    case "Droplets":
      return <Droplets className={cls} />;
    case "Fuel":
      return <Fuel className={cls} />;
    case "Package":
      return <Package className={cls} />;
    case "AlertTriangle":
      return <AlertTriangle className={cls} />;
    case "Wallet":
      return <Wallet className={cls} />;
    case "ClipboardCheck":
      return <ClipboardCheck className={cls} />;
  }
}

export default function DashboardHomepage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6FAF6]">
      <PortalHeader showPortalButton={true} />

      <main className="flex-1 w-full">
        {/* HERO SECTION — Bersih, lapang, dan terpusat */}
        <section className="bg-white border-b border-[#E3EBE3]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 text-center">
            <div className="flex justify-center mb-7">
              <GgfLogo height={64} />
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-[#26352A] tracking-tight">
              Portal Dashboard Irigasi
            </h1>

            <p className="mt-4 text-sm sm:text-base text-[#737D75] leading-relaxed max-w-2xl mx-auto">
              Portal terpusat untuk memantau, mengelola, dan mengoptimalkan
              operasional irigasi di Plantation Group 1 – Great Giant Pineapple.
            </p>
          </div>
        </section>

        {/* BAGIAN MENU IRIGASI */}
        <section
          aria-labelledby="pilih-menu-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
            <div>
              <h2
                id="pilih-menu-heading"
                className="text-xl sm:text-2xl font-bold text-[#26352A]"
              >
                Pilih Menu Irigasi
              </h2>
              <p className="text-sm text-[#737D75] mt-1">
                Pilih salah satu menu untuk membuka sistem informasi irigasi
                yang tersedia.
              </p>
            </div>

            <div className="text-xs sm:text-sm font-semibold text-[#145E2E] bg-[#E8F5E9] border border-[#E3EBE3] rounded-lg px-3.5 py-2 self-start sm:self-auto">
              6 Menu Irigasi
            </div>
          </div>

          {/* 6 Card Menu: Desktop 3 kolom x 2 baris, Tablet 2 kolom, Mobile 1 kolom */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PORTAL_MENUS.map((menu) => (
              <article
                key={menu.id}
                className="bg-white rounded-[18px] border border-[#E3EBE3] shadow-[0_2px_8px_rgba(23,37,28,0.04)] hover:shadow-[0_6px_18px_rgba(23,37,28,0.07)] hover:border-[#1B7A3D]/40 transition-all duration-200 flex flex-col overflow-hidden h-full"
              >
                {/* Garis aksen hijau pada bagian paling atas card */}
                <div className="h-1 w-full bg-[#1F8543]" />

                <div className="p-[26px] flex flex-col flex-1">
                  {/* Bagian atas: Ikon kecil kiri atas + Badge status kanan atas */}
                  <div className="flex items-start justify-between gap-3 mb-5">
                    <div className="h-10 w-10 rounded-xl bg-[#E8F5E9] flex items-center justify-center shrink-0">
                      <MenuIcon name={menu.iconName} />
                    </div>

                    {menu.isActive ? (
                      <span className="inline-flex items-center rounded-full bg-[#E8F5E9] border border-[#1B7A3D]/20 px-3 py-1 text-xs font-semibold text-[#145E2E]">
                        {menu.status}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-[#FFE477] px-3 py-1 text-xs font-semibold text-[#5C4500]">
                        {menu.status}
                      </span>
                    )}
                  </div>

                  {/* Bagian tengah: Judul, Nama Sistem hijau, Deskripsi singkat */}
                  <h3 className="text-lg font-bold text-[#26352A] leading-snug">
                    {menu.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#1B7A3D] mt-1">
                    {menu.systemName}
                  </p>
                  <p className="text-sm text-[#737D75] leading-relaxed mt-3 mb-6 flex-1">
                    {menu.description}
                  </p>

                  {/* Bagian bawah: Tombol menu */}
                  <div className="mt-auto">
                    {menu.isActive ? (
                      <Link
                        href={menu.href}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B7A3D] hover:bg-[#145E2E] text-white font-semibold text-sm px-4 py-2.5 transition"
                      >
                        <span>{menu.buttonLabel}</span>
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F6FAF6] border border-[#E3EBE3] text-[#737D75] font-medium text-sm px-4 py-2.5 cursor-not-allowed"
                      >
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>{menu.buttonLabel}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E3EBE3] bg-white py-5 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#737D75]">
          <p>Portal Dashboard Irigasi – Sistem Informasi Irigasi Estate PG 1</p>
          <p>Great Giant Pineapple (GGP) &copy; {new Date().getFullYear()}</p>
        </div>
      </footer>
    </div>
  );
}
