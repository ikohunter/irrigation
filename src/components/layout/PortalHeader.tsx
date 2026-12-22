"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import {
  ChevronDown,
  LogOut,
  LogIn,
  Settings,
  Globe,
  User as UserIcon,
  ShieldCheck,
  Menu,
  Sun,
  Moon,
  LayoutDashboard,
} from "lucide-react";
import { GgfLogo } from "@/components/brand/GgfLogo";
import { useTheme } from "@/components/providers/AppProviders";

interface PortalHeaderProps {
  showPortalButton?: boolean;
  onToggleMobileSidebar?: () => void;
}

export function PortalHeader({
  showPortalButton = true,
  onToggleMobileSidebar,
}: PortalHeaderProps) {
  const { data: session } = useSession();
  const { theme, toggleTheme } = useTheme();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const user = session?.user;

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#E3EBE3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Kiri: Logo GGF + Nama Sistem + Subjudul */}
        <div className="flex items-center gap-3 min-w-0">
          {onToggleMobileSidebar && (
            <button
              type="button"
              onClick={onToggleMobileSidebar}
              className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-[#737D75] hover:text-[#26352A] hover:bg-[#E8F5E9] transition"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <Link href="/dashboard" className="flex items-center gap-3.5 min-w-0">
            <GgfLogo height={36} />
            <div className="min-w-0 leading-tight">
              <p className="text-sm sm:text-base font-bold text-[#26352A] truncate">
                Portal Dashboard Irigasi
              </p>
              <p className="text-[11px] sm:text-xs font-medium text-[#737D75] truncate mt-0.5">
                Sistem Informasi Irigasi Estate PG 1
              </p>
            </div>
          </Link>
        </div>

        {/* Kanan: Toggle Tema + Pill Portal Utama Estate + Pill Login / Profil Pengguna */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
            aria-label={theme === "dark" ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
            className="inline-flex items-center justify-center rounded-full border border-[#E3EBE3] bg-white hover:bg-[#F6FAF6] h-9 w-9 text-[#26352A] transition cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-[#FFE477]" />
            ) : (
              <Moon className="h-4 w-4 text-[#737D75]" />
            )}
          </button>

          {showPortalButton && (
            <a
              href="https://estatepg1.online/"
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#E3EBE3] bg-white hover:bg-[#F6FAF6] hover:border-[#1F8543]/40 px-4 py-2 text-xs font-semibold text-[#26352A] transition shadow-[0_1px_2px_rgba(38,53,42,0.03)]"
            >
              <Globe className="h-3.5 w-3.5 text-[#737D75]" />
              <span>Portal Utama Estate</span>
            </a>
          )}

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-full border border-[#E3EBE3] bg-white hover:bg-[#E8F5E9] hover:border-[#1B7A3D]/40 px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#145E2E] transition shadow-[0_1px_2px_rgba(38,53,42,0.03)]"
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-[#1B7A3D]" />
            <span>Portal Irigasi</span>
          </Link>

          {!user ? (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full bg-[#1B7A3D] hover:bg-[#145E2E] px-4 py-2 text-xs font-semibold text-white transition shadow-[0_1px_2px_rgba(38,53,42,0.06)]"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Login</span>
            </Link>
          ) : (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="flex items-center gap-2 rounded-full border border-[#E3EBE3] bg-white hover:bg-[#F6FAF6] pl-2 pr-3 py-1.5 transition cursor-pointer"
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
            >
              <div className="h-7 w-7 rounded-full bg-[#E8F5E9] border border-[#1B7A3D]/20 flex items-center justify-center text-[#145E2E] font-bold text-[11px] shrink-0">
                {user?.name
                  ? user.name
                      .split(" ")
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()
                  : "PG"}
              </div>
              <span className="hidden md:inline text-xs font-semibold text-[#26352A] max-w-[130px] truncate">
                {user?.name || "Pengguna"}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#737D75] transition-transform ${
                  dropdownOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {dropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-[#E3EBE3] shadow-lg py-2 z-50"
              >
                <div className="px-4 py-2.5 border-b border-[#E3EBE3]">
                  <p className="text-xs font-bold text-[#26352A] truncate">
                    {user?.name || "Pengguna"}
                  </p>
                  <p className="text-[11px] text-[#737D75] truncate">
                    {user?.email || user?.username}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5E9] px-2 py-0.5 text-[10px] font-semibold text-[#145E2E]">
                      <ShieldCheck className="h-3 w-3" />
                      {user?.role === "ADMIN"
                        ? "Admin Master"
                        : `User ${user?.wilayahKode || "Area"}`}
                    </span>
                  </div>
                </div>

                <div className="py-1">
                  <Link
                    href="/dashboard"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#26352A] hover:bg-[#E8F5E9] hover:text-[#145E2E] transition"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#737D75]" />
                    <span>Portal Utama</span>
                  </Link>

                  {user?.role === "ADMIN" && (
                    <Link
                      href="/dashboard/pengaturan"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#26352A] hover:bg-[#E8F5E9] hover:text-[#145E2E] transition"
                    >
                      <Settings className="h-3.5 w-3.5 text-[#737D75]" />
                      <span>Pengaturan Sistem</span>
                    </Link>
                  )}
                </div>

                <div className="border-t border-[#E3EBE3] pt-1">
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/login" })}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </header>
  );
}
