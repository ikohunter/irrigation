import React from "react";
import Link from "next/link";
import { Construction, ArrowLeft } from "lucide-react";

interface UnderConstructionViewProps {
  title: string;
  systemName: string;
  description: string;
  plannedFeatures: string[];
}

export function UnderConstructionView({
  title,
  systemName,
  description,
  plannedFeatures,
}: UnderConstructionViewProps) {
  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="h-1.5 w-full bg-[#FFE477]" />
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FFE477]/35 border border-[#FFE477] px-3.5 py-1 text-xs font-bold text-[#6E5300]">
              <Construction className="h-4 w-4" />
              <span>Dalam Pembuatan</span>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B7A3D] hover:text-[#145E2E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Portal Utama
            </Link>
          </div>

          <h1 className="text-2xl font-bold text-[#26352A]">{title}</h1>
          <p className="text-sm font-semibold text-[#1B7A3D] mt-1">{systemName}</p>
          <p className="text-sm text-[#737D75] mt-3 leading-relaxed">{description}</p>

          <div className="mt-6 rounded-xl bg-[#F6FAF6] border border-slate-200/80 p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#26352A] mb-3">
              Ruang Lingkup Fitur yang Disiapkan
            </h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {plannedFeatures.map((feat) => (
                <li
                  key={feat}
                  className="flex items-center gap-2 text-xs text-[#737D75]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1B7A3D] shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
