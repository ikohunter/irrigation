"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cog, Waves, Cylinder, Ruler, Gauge } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Engine", href: "/dashboard/inventarisasi/engine", icon: Cog },
  { label: "Irrigator", href: "/dashboard/inventarisasi/irrigator", icon: Waves },
  { label: "Pipa", href: "/dashboard/inventarisasi/pipa", icon: Cylinder },
  { label: "Kalibrasi Tangki", href: "/dashboard/inventarisasi/kalibrasi-tangki", icon: Ruler },
  { label: "Kalibrasi Engine", href: "/dashboard/inventarisasi/kalibrasi-engine", icon: Gauge },
];

export function InventarisasiTabs() {
  const pathname = usePathname();

  return (
    <div className="grid grid-rows-2 grid-flow-col auto-cols-max sm:flex sm:flex-wrap sm:items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center justify-start gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap transition",
              active
                ? "bg-[#1B7A3D] text-white shadow-xs"
                : "bg-white border border-slate-200 text-[#737D75] hover:text-[#26352A] hover:bg-[#E8F5E9]/60"
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function InventarisasiStickyHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="shrink-0 -mx-2.5 sm:-mx-4 lg:-mx-5 px-2.5 sm:px-4 lg:px-5 pb-2.5 mb-2.5 bg-[#F6FAF6] border-b border-slate-200">
      <div className="mb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-[#26352A] truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="hidden md:block text-xs sm:text-sm text-[#737D75] truncate">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>
      <InventarisasiTabs />
    </div>
  );
}
