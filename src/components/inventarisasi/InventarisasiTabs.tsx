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
    <div className="mb-6 grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 border-b border-slate-200 pb-3">
      {TABS.map((tab, idx) => {
        const Icon = tab.icon;
        const active = pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "w-full sm:w-auto inline-flex items-center justify-center sm:justify-start gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition",
              idx === TABS.length - 1 && "col-span-2 sm:col-span-1",
              active
                ? "bg-[#1B7A3D] text-white shadow-xs"
                : "bg-white border border-slate-200 text-[#737D75] hover:text-[#26352A] hover:bg-[#E8F5E9]/60"
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
