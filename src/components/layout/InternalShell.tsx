"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  MoveHorizontal,
  Wrench,
  ClipboardCheck,
  Droplets,
  Fuel,
  AlertTriangle,
  Wallet,
  Settings,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { PortalHeader } from "@/components/layout/PortalHeader";
import { cn } from "@/lib/utils";

interface SidebarNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  inventarisasiGroup?: boolean;
  badge?: string;
  exact?: boolean;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  { label: "Realisasi Irigasi", href: "/dashboard/realisasi-irigasi", icon: Droplets },
  { label: "Monitoring Solar", href: "/dashboard/monitoring-solar", icon: Fuel },
  { label: "Dashboard", href: "/dashboard/inventarisasi", icon: LayoutDashboard, exact: true, inventarisasiGroup: true },
  { label: "Inventarisasi Unit", href: "/dashboard/inventarisasi/engine", icon: Package, inventarisasiGroup: true },
  { label: "Serah Terima Antar FS", href: "/dashboard/inventarisasi/serah-terima", icon: ArrowLeftRight, inventarisasiGroup: true },
  { label: "Serah Terima FS ke Wilayah", href: "/dashboard/inventarisasi/serah-terima-wilayah", icon: ClipboardCheck, inventarisasiGroup: true },
  { label: "Moving Pipa", href: "/dashboard/inventarisasi/moving-pipa", icon: MoveHorizontal, inventarisasiGroup: true },
  { label: "Data Perbaikan", href: "/dashboard/inventarisasi/perbaikan", icon: Wrench, inventarisasiGroup: true },
  { label: "Early Warning Unit", href: "/dashboard/early-warning", icon: AlertTriangle },
  { label: "Summary Cost", href: "/dashboard/summary-cost", icon: Wallet },
  { label: "Portal Inspeksi Irigasi", href: "/dashboard/inspeksi-irigasi", icon: ClipboardCheck },
  { label: "Master Wilayah & Kode", href: "/dashboard/inventarisasi/master-wilayah", icon: MapPin, adminOnly: true, inventarisasiGroup: true },
  { label: "Pengaturan", href: "/dashboard/pengaturan", icon: Settings, adminOnly: true, inventarisasiGroup: true },
];

export function InternalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = session?.user?.role === "ADMIN";
  const isInventarisasiSection =
    pathname.startsWith("/dashboard/inventarisasi") ||
    pathname.startsWith("/dashboard/pengaturan");

  const isActiveRoute = (item: SidebarNavItem) => {
    if (item.exact) return pathname === item.href;
    if (item.href === "/dashboard/inventarisasi/engine") {
      return (
        pathname.startsWith("/dashboard/inventarisasi/engine") ||
        pathname.startsWith("/dashboard/inventarisasi/irrigator") ||
        pathname.startsWith("/dashboard/inventarisasi/pipa") ||
        pathname.startsWith("/dashboard/inventarisasi/kalibrasi-tangki") ||
        pathname.startsWith("/dashboard/inventarisasi/kalibrasi-engine")
      );
    }
    return pathname.startsWith(item.href);
  };

  const navContent = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navigasi Modul">
      {SIDEBAR_ITEMS.filter(
        (item) =>
          (!item.adminOnly || isAdmin) &&
          (!isInventarisasiSection || item.inventarisasiGroup)
      ).map((item) => {
        const Icon = item.icon;
        const active = isActiveRoute(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => isMobile && setMobileOpen(false)}
            title={collapsed && !isMobile ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors",
              active
                ? "bg-[#E8F5E9] text-[#145E2E] border border-[#1B7A3D]/20"
                : "text-[#737D75] hover:bg-[#F6FAF6] hover:text-[#26352A]"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                active ? "text-[#1B7A3D]" : "text-[#737D75]"
              )}
            />
            {(!collapsed || isMobile) && (
              <>
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge && (
                  <span className="rounded-full bg-[#FFE477] px-2 py-0.5 text-[10px] font-bold text-[#5C4500]">
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6FAF6]">
      <PortalHeader
        showPortalButton={true}
        onToggleMobileSidebar={() => setMobileOpen(true)}
      />

      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden lg:flex flex-col bg-white border-r border-[#E3EBE3] shrink-0 transition-all duration-200",
            collapsed ? "w-[72px]" : "w-64"
          )}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            {!collapsed && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#737D75]">
                Menu Navigasi
              </span>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              className="ml-auto rounded-md p-1.5 text-[#737D75] hover:bg-[#E8F5E9] hover:text-[#145E2E] transition cursor-pointer"
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>
          {navContent(false)}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
              <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200">
                <span className="text-sm font-bold text-[#26352A]">
                  Menu Irigasi PG 1
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-[#737D75] hover:bg-slate-100"
                  aria-label="Tutup menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {navContent(true)}
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
