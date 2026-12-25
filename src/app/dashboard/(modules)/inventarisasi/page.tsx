"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Cog,
  Waves,
  Cylinder,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  BarChart3,
  ClipboardList,
  Activity,
  Gauge,
  ClipboardCheck,
  MapPin,
  ArrowUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  LabelList,
} from "recharts";

interface MatrixRow {
  area: string;
  Ready: number;
  Perbaikan: number;
  Dipinjam: number;
  FADA: number;
  Total: number;
}

interface CapabilityRow {
  label: string;
  Good: number;
  Average: number;
  Poor: number;
}

interface PosisiUnitRow {
  area: string;
  stayDiFs: number;
  keluarDiWilayah: number;
  total: number;
}

interface SummaryResponse {
  stats: {
    totalEngine: number;
    engineReady: number;
    engineFada: number;
    enginePerbaikan: number;
    engineDipinjam: number;
    engineGoodPct: number;
    totalIrrigator: number;
    irrigatorReady: number;
    irrigatorFada: number;
    irrigatorGoodPct: number;
    pipaBtgTotal: number;
    peRolTotal: number;
    totalSerahTerima: number;
    totalSerahTerimaWilayah?: number;
    totalMovingPipa: number;
  };
  kesiapanEngine: {
    deepWell: MatrixRow[];
    reservoir: MatrixRow[];
    total: MatrixRow[];
  };
  kesiapanIrrigator: {
    iti: MatrixRow[];
    bti: MatrixRow[];
    total: MatrixRow[];
  };
  engineCapability: Array<{ name: string; value: number }>;
  irrigatorCapability: Array<{ name: string; value: number }>;
  capabilityMatrix?: {
    engineByArea: CapabilityRow[];
    engineByJenis: CapabilityRow[];
    irrigatorByArea: CapabilityRow[];
    irrigatorByJenis: CapabilityRow[];
  };
  pipaDetail: Array<{
    id: number;
    area: string;
    jenisPipa: string;
    satuan: string;
    good: number;
    average: number;
    poor: number;
    reject: number;
    grandTotal: number;
  }>;
  pipaByJenis: Array<{
    jenisPipa: string;
    satuan: string;
    good: number;
    average: number;
    poor: number;
    reject: number;
    grandTotal: number;
  }>;
  fadaList: {
    engines: Array<{ kodeUnit: string; area: string; tipe: string }>;
    irrigators: Array<{ kodeUnit: string; area: string; tipe: string }>;
  };
  engineByTipe: Array<{
    tipe: string;
    Kijung: number;
    Lakop: number;
    Divisi2: number;
    Total: number;
  }>;
  coverUnit: Array<{
    sumberAir: string;
    Kijung: number;
    Lakop: number;
    Divisi2: number;
    Total: number;
    persen: number;
  }>;
  pipaUsability: Array<{
    area: string;
    jenisPipa: string;
    goodAveragePct: number;
    goodPoorPct: number;
  }>;
  kalibrasiSummary: {
    deepWell: Array<{ area: string; sudah: number; belum: number; persen: number }>;
    reservoir: Array<{ area: string; sudah: number; belum: number; persen: number }>;
    total: Array<{ area: string; sudah: number; belum: number; persen: number }>;
  };
  serahTerimaWilayah?: {
    byArea: Array<{
      area: string;
      Selesai: number;
      PraIrigasi: number;
      TotalDokumen: number;
      TotalItem: number;
    }>;
    byKategori: Array<{
      kategori: string;
      Kijung: number;
      Lakop: number;
      Divisi2: number;
      Total: number;
    }>;
    totals: {
      totalDokumen: number;
      selesai: number;
      praIrigasi: number;
      totalItem: number;
    };
  };
  posisiUnitFsWilayah?: {
    engine: PosisiUnitRow[];
    irrigator: PosisiUnitRow[];
    pipa: PosisiUnitRow[];
  };
}

// Indikator Grade & Pipa: Good (Biru Muda), Average (Hijau), Poor (Kuning), Reject (Merah)
const CAP_COLORS = ["#0070C0", "#00B050", "#FFFF00", "#FF0000"];

// Palet Stacked Chart Kesiapan Unit (Sesuai Standar Indikator)
const STACK_STATUS_CONFIG = [
  { key: "Ready" as const, label: "Ready", color: "#00B050", textColor: "#FFFFFF" },
  { key: "Perbaikan" as const, label: "Perbaikan", color: "#FFFF00", textColor: "#1F2937" },
  { key: "Dipinjam" as const, label: "Dipinjam", color: "#FFC000", textColor: "#1F2937" },
  { key: "FADA" as const, label: "FADA", color: "#FF0000", textColor: "#FFFFFF" },
];

function makeTopRoundedBarShape(key: keyof MatrixRow) {
  const order: Array<keyof MatrixRow> = ["Ready", "Perbaikan", "Dipinjam", "FADA"];
  const myIdx = order.indexOf(key);

  const ShapeComponent = (props: unknown) => {
    const { x = 0, y = 0, width = 0, height = 0, fill = "#1B7A3D", payload } = (props ?? {}) as {
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      fill?: string;
      payload?: MatrixRow;
    };
    if (!height || height <= 0 || !width || width <= 0) return null;

    const hasHigherNonZero =
      payload != null &&
      order.slice(myIdx + 1).some((k) => Number(payload[k] ?? 0) > 0);

    if (!hasHigherNonZero) {
      const r = Math.min(6, width / 2, height);
      const d = `M${x},${y + height} L${x},${y + r} Q${x},${y} ${x + r},${y} L${
        x + width - r
      },${y} Q${x + width},${y} ${x + width},${y + r} L${x + width},${y + height} Z`;
      return <path d={d} fill={fill} />;
    }

    return <rect x={x} y={y} width={width} height={height} fill={fill} />;
  };
  ShapeComponent.displayName = `StackedBar_${String(key)}`;
  return ShapeComponent;
}

function makeInsideStackLabel(textColor: string, bgColor?: string) {
  const LabelComponent = (props: unknown) => {
    const { x = 0, y = 0, width = 0, height = 0, value } = (props ?? {}) as {
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      value?: number | string;
    };
    const num = Number(value ?? 0);
    if (!num || num <= 0) return null;
    const h = Number(height);
    const cx = Number(x) + Number(width) / 2;
    const cy = Number(y) + h / 2;
    const fontSize = h < 11 ? 9.5 : h < 15 ? 10.5 : h < 18 ? 11 : 12;
    return (
      <text
        x={cx}
        y={cy}
        fill={textColor}
        textAnchor="middle"
        dominantBaseline="central"
        stroke={h < 14 && bgColor ? bgColor : undefined}
        strokeWidth={h < 14 && bgColor ? 2.5 : undefined}
        style={{
          fontSize,
          fontWeight: 700,
          paintOrder: h < 14 && bgColor ? "stroke" : undefined,
        }}
      >
        {num}
      </text>
    );
  };
  LabelComponent.displayName = "InsideStackLabel";
  return LabelComponent;
}

function SummaryStackedChartCard({
  title,
  readyCount,
  totalCount,
  rows,
}: {
  title: string;
  readyCount: number;
  totalCount: number;
  rows: MatrixRow[];
}) {
  return (
    <div className="bg-white rounded-2xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-[0_2px_10px_rgba(38,53,42,0.04)] flex flex-col">
      {/* Header Banner Hijau Tua Setema Web */}
      <div className="bg-[#145E2E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-bold tracking-wide">{title}</h2>
        <span className="inline-flex items-center rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[11px] font-semibold text-white">
          Ready: {readyCount} / {totalCount}
        </span>
      </div>

      {/* Area Grafik Stacked Responsif */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="h-64 sm:h-72 md:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              margin={{ top: 14, right: 12, left: 12, bottom: 4 }}
              barCategoryGap="28%"
            >
              <CartesianGrid vertical={false} stroke="#DCE6DD" strokeWidth={1} />
              <XAxis
                dataKey="area"
                tickLine={false}
                axisLine={{ stroke: "#145E2E", strokeWidth: 1.5 }}
                tick={{ fontSize: 12, fontWeight: 700, fill: "#26352A" }}
              />
              <YAxis hide allowDecimals={false} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: "#E8F5E9", opacity: 0.45 }}
              />
              {STACK_STATUS_CONFIG.map((cfg) => (
                <Bar
                  key={cfg.key}
                  dataKey={cfg.key}
                  name={cfg.label}
                  stackId="kesiapan"
                  fill={cfg.color}
                  maxBarSize={68}
                  shape={makeTopRoundedBarShape(cfg.key)}
                >
                  <LabelList
                    dataKey={cfg.key}
                    content={makeInsideStackLabel(cfg.textColor, cfg.color)}
                  />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Legenda Status Bawah & Garis Aksen Setema Web */}
        <div className="mt-3 pt-3 border-t border-[#E3EBE3] border-b-2 border-b-[#145E2E] pb-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-[#26352A]">
          {STACK_STATUS_CONFIG.map((cfg) => (
            <div key={cfg.key} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-[3px] shrink-0 border border-black/10"
                style={{ backgroundColor: cfg.color }}
              />
              <span>{cfg.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E3EBE3",
  borderRadius: "12px",
  boxShadow: "0 8px 24px rgba(38, 53, 42, 0.08)",
  fontSize: "12px",
  color: "#26352A",
};

function fmt(n: number | undefined | null) {
  return new Intl.NumberFormat("id-ID").format(n ?? 0);
}

function MatrixTable({ title, rows }: { title: string; rows: MatrixRow[] }) {
  const sum = rows.reduce(
    (acc, r) => ({
      Ready: acc.Ready + r.Ready,
      Perbaikan: acc.Perbaikan + r.Perbaikan,
      Dipinjam: acc.Dipinjam + r.Dipinjam,
      FADA: acc.FADA + r.FADA,
      Total: acc.Total + r.Total,
    }),
    { Ready: 0, Perbaikan: 0, Dipinjam: 0, FADA: 0, Total: 0 }
  );

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-1.5">
        <span className="inline-flex items-center rounded-md bg-[#E8F5E9] border border-[#C6DEC9] px-2.5 py-0.5 text-xs font-bold text-[#145E2E]">
          {title}
        </span>
        <span className="text-[11px] font-semibold text-[#66736B]">
          Total: <strong className="text-[#26352A]">{fmt(sum.Total)}</strong> unit
        </span>
      </div>
      <div className="overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896] flex-1 bg-white">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="bg-[#145E2E] text-white">
            <tr>
              <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Area</th>
              <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Ready</th>
              <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Perbaikan</th>
              <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Dipinjam</th>
              <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">FADA</th>
              <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Total</th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {rows.map((r) => (
              <tr key={r.area} className="hover:bg-[#F6FAF6]">
                <td className="py-2 px-3 font-semibold text-[#26352A] border border-[#B3C6B7] whitespace-nowrap">{r.area}</td>
                <td className="py-2 px-2.5 text-right tabular-nums font-bold text-[#006B30] bg-[#D5F5E3] border border-[#B3C6B7]">{r.Ready}</td>
                <td className="py-2 px-2.5 text-right tabular-nums font-semibold text-[#6E5200] bg-[#FFF8B8] border border-[#B3C6B7]">{r.Perbaikan}</td>
                <td className="py-2 px-2.5 text-right tabular-nums font-semibold text-[#9A5B00] bg-[#FFE9C2] border border-[#B3C6B7]">{r.Dipinjam}</td>
                <td className="py-2 px-2.5 text-right tabular-nums font-semibold text-[#B91C1C] bg-[#FFD6D6] border border-[#B3C6B7]">{r.FADA}</td>
                <td className="py-2 px-2.5 text-right tabular-nums font-bold text-[#26352A] bg-[#F4F9F5] border border-[#B3C6B7]">{r.Total}</td>
              </tr>
            ))}
            <tr className="font-bold text-[#26352A]">
              <td className="py-2 px-3 bg-[#E8F5E9] border border-[#9AB2A0]">Total</td>
              <td className="py-2 px-2.5 text-right tabular-nums bg-[#BCECCF] text-[#005726] border border-[#9AB2A0]">{sum.Ready}</td>
              <td className="py-2 px-2.5 text-right tabular-nums bg-[#FFF08A] text-[#5C4400] border border-[#9AB2A0]">{sum.Perbaikan}</td>
              <td className="py-2 px-2.5 text-right tabular-nums bg-[#FFD99A] text-[#7A4500] border border-[#9AB2A0]">{sum.Dipinjam}</td>
              <td className="py-2 px-2.5 text-right tabular-nums bg-[#FFC2C2] text-[#991B1B] border border-[#9AB2A0]">{sum.FADA}</td>
              <td className="py-2 px-2.5 text-right tabular-nums bg-[#E8F5E9] text-[#145E2E] border border-[#9AB2A0]">{sum.Total}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DetailKesiapanCard({
  id,
  title,
  readyCount,
  totalCount,
  sections,
}: {
  id: string;
  title: string;
  readyCount: number;
  totalCount: number;
  sections: Array<{ title: string; rows: MatrixRow[] }>;
}) {
  return (
    <div
      id={id}
      className="scroll-mt-48 bg-white rounded-2xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-[0_2px_10px_rgba(38,53,42,0.04)]"
    >
      <div className="bg-[#145E2E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-bold tracking-wide">{title}</h2>
        <span className="inline-flex items-center rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[11px] font-semibold text-white">
          Ready: {readyCount} / {totalCount}
        </span>
      </div>

      <div className="p-4 sm:p-5 space-y-5">
        {sections.map((sec) => (
          <div
            key={sec.title}
            className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch pb-5 last:pb-0 border-b last:border-b-0 border-[#E3EBE3]"
          >
            <div className="lg:col-span-7">
              <MatrixTable title={sec.title} rows={sec.rows} />
            </div>
            <div className="lg:col-span-5 rounded-xl border border-[#E3EBE3] bg-[#FAFDFB] p-3 flex flex-col">
              <p className="text-[11px] font-bold text-[#26352A] mb-1 text-center">
                Grafik {sec.title}
              </p>
              <div className="h-44 sm:h-48 w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={sec.rows}
                    margin={{ top: 10, right: 8, left: 8, bottom: 2 }}
                    barCategoryGap="26%"
                  >
                    <CartesianGrid vertical={false} stroke="#DCE6DD" />
                    <XAxis
                      dataKey="area"
                      tickLine={false}
                      axisLine={{ stroke: "#145E2E", strokeWidth: 1.5 }}
                      tick={{ fontSize: 11, fontWeight: 700, fill: "#26352A" }}
                    />
                    <YAxis hide allowDecimals={false} />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      cursor={{ fill: "#E8F5E9", opacity: 0.45 }}
                    />
                    {STACK_STATUS_CONFIG.map((cfg) => (
                      <Bar
                        key={cfg.key}
                        dataKey={cfg.key}
                        name={cfg.label}
                        stackId={`detail-${sec.title}`}
                        fill={cfg.color}
                        maxBarSize={48}
                        shape={makeTopRoundedBarShape(cfg.key)}
                      >
                        <LabelList
                          dataKey={cfg.key}
                          content={makeInsideStackLabel(cfg.textColor, cfg.color)}
                        />
                      </Bar>
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="px-4 pb-4 pt-3 border-t border-[#E3EBE3] flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-[#26352A]">
        {STACK_STATUS_CONFIG.map((cfg) => (
          <div key={cfg.key} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-[3px] border border-black/10"
              style={{ backgroundColor: cfg.color }}
            />
            <span>{cfg.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const GRADE_CONFIG = [
  { key: "Good" as const, label: "Good", color: "#0070C0", soft: "#D6ECFF", strong: "#BFE0FF", text: "#004E8C", labelText: "#FFFFFF" },
  { key: "Average" as const, label: "Average", color: "#00B050", soft: "#D5F5E3", strong: "#BCECCF", text: "#006B30", labelText: "#FFFFFF" },
  { key: "Poor" as const, label: "Poor", color: "#FFFF00", soft: "#FFF8B8", strong: "#FFF08A", text: "#6E5200", labelText: "#1F2937" },
];

function CapabilityTable({
  heading,
  rows,
  showTotal,
}: {
  heading: string;
  rows: CapabilityRow[];
  showTotal?: boolean;
}) {
  const sum = (k: "Good" | "Average" | "Poor") => rows.reduce((s, r) => s + r[k], 0);
  return (
    <div className="overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896] bg-white">
      <table className="w-full text-xs text-left border-collapse">
        <thead className="bg-[#145E2E] text-white">
          <tr>
            <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">{heading}</th>
            {GRADE_CONFIG.map((g) => (
              <th key={g.key} className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">
                {g.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-1.5 px-3 font-medium text-[#26352A] border border-[#B3C6B7]">{r.label}</td>
              {GRADE_CONFIG.map((g) => (
                <td
                  key={g.key}
                  className="py-1.5 px-2 text-right tabular-nums font-bold border border-[#B3C6B7]"
                  style={{ backgroundColor: g.soft, color: g.text }}
                >
                  {r[g.key]}
                </td>
              ))}
            </tr>
          ))}
          {showTotal && (
            <tr className="font-bold">
              <td className="py-1.5 px-3 bg-[#E8F5E9] text-[#26352A] border border-[#9AB2A0]">Total</td>
              {GRADE_CONFIG.map((g) => (
                <td
                  key={g.key}
                  className="py-1.5 px-2 text-right tabular-nums border border-[#9AB2A0]"
                  style={{ backgroundColor: g.strong, color: g.text }}
                >
                  {sum(g.key)}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function CapabilityCard({
  title,
  goodPct,
  areaRows,
  jenisRows,
  jenisHeading,
}: {
  title: string;
  goodPct: number;
  areaRows: CapabilityRow[];
  jenisRows: CapabilityRow[];
  jenisHeading: string;
}) {
  return (
    <div className="bg-white rounded-2xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-[0_2px_10px_rgba(38,53,42,0.04)]">
      <div className="bg-[#145E2E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-bold tracking-wide">{title}</h2>
        <span className="inline-flex items-center rounded-md bg-[#0070C0] text-white px-2.5 py-0.5 text-xs font-bold border border-white/30">
          {goodPct}% Good
        </span>
      </div>

      <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Tabel (kiri) */}
        <div className="xl:col-span-4 space-y-4">
          <CapabilityTable heading="Area" rows={areaRows} showTotal />
          <CapabilityTable heading={jenisHeading} rows={jenisRows} />
        </div>

        {/* Grafik per Area (cluster) */}
        <div className="xl:col-span-4 rounded-xl border border-[#E3EBE3] p-3 flex flex-col">
          <p className="text-[11px] font-bold text-[#26352A] mb-1 text-center">Per Area</p>
          <div className="h-60 sm:h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={areaRows} margin={{ top: 18, right: 6, left: 6, bottom: 4 }} barCategoryGap="22%" barGap={2}>
                <CartesianGrid vertical={false} stroke="#DCE6DD" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={{ stroke: "#145E2E", strokeWidth: 1.5 }}
                  tick={{ fontSize: 11, fontWeight: 700, fill: "#26352A" }}
                />
                <YAxis hide allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#E8F5E9", opacity: 0.45 }} />
                {GRADE_CONFIG.map((g) => (
                  <Bar key={g.key} dataKey={g.key} name={g.label} fill={g.color} radius={[4, 4, 0, 0]} maxBarSize={22} stroke={g.key === "Poor" ? "#D4C400" : undefined}>
                    <LabelList dataKey={g.key} position="top" style={{ fontSize: 10, fontWeight: 700, fill: "#26352A" }} />
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Grafik per Jenis (stacked) */}
        <div className="xl:col-span-4 rounded-xl border border-[#E3EBE3] p-3 flex flex-col">
          <p className="text-[11px] font-bold text-[#26352A] mb-1 text-center">Per {jenisHeading}</p>
          <div className="h-60 sm:h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={jenisRows} margin={{ top: 18, right: 6, left: 6, bottom: 4 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="#DCE6DD" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={{ stroke: "#145E2E", strokeWidth: 1.5 }}
                  tick={{ fontSize: 11, fontWeight: 700, fill: "#26352A" }}
                />
                <YAxis hide allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#E8F5E9", opacity: 0.45 }} />
                {GRADE_CONFIG.map((g) => (
                  <Bar key={g.key} dataKey={g.key} name={g.label} stackId="cap" fill={g.color} maxBarSize={64}>
                    <LabelList dataKey={g.key} content={makeInsideStackLabel(g.labelText, g.color)} />
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Legenda */}
      <div className="px-4 pb-4 -mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-[#26352A] border-t border-[#E3EBE3] pt-3">
        {GRADE_CONFIG.map((g) => (
          <div key={g.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-[3px] border border-black/10" style={{ backgroundColor: g.color }} />
            <span>{g.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

type KalibrasiRow = { area: string; sudah: number; belum: number; persen: number };

function KalibrasiDonut({ row }: { row: KalibrasiRow }) {
  const total = row.sudah + row.belum;
  const chartData =
    total > 0
      ? [
          { name: "Sudah", value: row.sudah },
          { name: "Belum", value: row.belum },
        ]
      : [{ name: "Belum", value: 1 }];
  return (
    <div className="relative h-36 sm:h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="58%"
            outerRadius="92%"
            startAngle={90}
            endAngle={-270}
            stroke="#FFFFFF"
            strokeWidth={2}
            isAnimationActive={false}
          >
            {chartData.map((d) => (
              <Cell key={d.name} fill={d.name === "Sudah" ? "#1B7A3D" : "#DC2626"} />
            ))}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE} />
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-[11px] font-bold text-[#26352A] leading-tight">{row.area}</span>
        <span className="text-lg font-bold text-[#145E2E] leading-tight">{row.persen}%</span>
      </div>
    </div>
  );
}

function KalibrasiBlock({ title, rows }: { title: string; rows: KalibrasiRow[] }) {
  const sumSudah = rows.reduce((s, r) => s + r.sudah, 0);
  const sumBelum = rows.reduce((s, r) => s + r.belum, 0);
  const sumAll = sumSudah + sumBelum;
  const pct = sumAll > 0 ? Math.round((sumSudah / sumAll) * 100) : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
      <div className="md:col-span-5 overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896] bg-white">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr>
              <th colSpan={4} className="py-1.5 px-3 text-center font-bold bg-[#145E2E] text-white border border-[#2B7A46]">
                {title}
              </th>
            </tr>
            <tr className="bg-[#145E2E] text-white">
              <th className="py-1.5 px-2.5 text-center font-semibold border border-[#2B7A46]">Area</th>
              <th className="py-1.5 px-2 text-center font-semibold border border-[#2B7A46]">Sudah</th>
              <th className="py-1.5 px-2 text-center font-semibold border border-[#2B7A46]">Belum</th>
              <th className="py-1.5 px-2 text-center font-semibold border border-[#2B7A46]">%Kalibrasi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.area}>
                <td className="py-1.5 px-2.5 font-medium border border-[#B3C6B7]">{r.area}</td>
                <td className="py-1.5 px-2 text-right tabular-nums bg-[#D5F5E3] text-[#006B30] font-bold border border-[#B3C6B7]">{r.sudah}</td>
                <td className="py-1.5 px-2 text-right tabular-nums bg-[#FFD6D6] text-[#B91C1C] font-bold border border-[#B3C6B7]">{r.belum}</td>
                <td className="py-1.5 px-2 text-right tabular-nums bg-[#FFE9C2] text-[#9A5B00] font-bold border border-[#B3C6B7]">{r.persen}%</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-1.5 px-2.5 bg-[#E8F5E9] border border-[#9AB2A0]">Total</td>
              <td className="py-1.5 px-2 text-right tabular-nums bg-[#BCECCF] text-[#005726] border border-[#9AB2A0]">{sumSudah}</td>
              <td className="py-1.5 px-2 text-right tabular-nums bg-[#FFC2C2] text-[#991B1B] border border-[#9AB2A0]">{sumBelum}</td>
              <td className="py-1.5 px-2 text-right tabular-nums bg-[#FFD99A] text-[#7A4500] border border-[#9AB2A0]">{pct}%</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="md:col-span-7 grid grid-cols-3 gap-2 sm:gap-4">
        {rows.map((r) => (
          <KalibrasiDonut key={r.area} row={r} />
        ))}
      </div>
    </div>
  );
}

function KalibrasiEngineSection({
  deepWell,
  reservoir,
  total,
}: {
  deepWell: KalibrasiRow[];
  reservoir: KalibrasiRow[];
  total: KalibrasiRow[];
}) {
  return (
    <div className="bg-white rounded-2xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-[0_2px_10px_rgba(38,53,42,0.04)] mt-6">
      <div className="bg-[#145E2E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-bold tracking-wide">Kalibrasi Engine</h2>
        <span className="inline-flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1B7A3D] border border-white/70" /> Sudah
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#DC2626] border border-white/70" /> Belum
          </span>
        </span>
      </div>
      <div className="p-4 sm:p-5 space-y-6">
        <KalibrasiBlock title="Deep Well" rows={deepWell} />
        <div className="border-t border-[#E3EBE3]" />
        <KalibrasiBlock title="Reservoir" rows={reservoir} />
        <div className="border-t border-[#E3EBE3]" />
        <KalibrasiBlock title="Total" rows={total} />
      </div>
    </div>
  );
}

function SerahTerimaWilayahSection({
  data,
}: {
  data?: SummaryResponse["serahTerimaWilayah"];
}) {
  const byArea = data?.byArea ?? [];
  const byKategori = data?.byKategori ?? [];
  const totals = data?.totals ?? {
    totalDokumen: 0,
    selesai: 0,
    praIrigasi: 0,
    totalItem: 0,
  };

  return (
    <div className="bg-white rounded-2xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-[0_2px_10px_rgba(38,53,42,0.04)] mt-6">
      <div className="bg-[#145E2E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm sm:text-base font-bold tracking-wide">
            Serah Terima FS ke Wilayah
          </h2>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
            {totals.totalDokumen} Berita Acara &bull; {totals.totalItem} Unit/Item
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#00B050] border border-white/70" /> Selesai (Pra &amp; After)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FFC000] border border-white/70" /> Pra Irigasi (Proses)
          </span>
          <Link
            href="/dashboard/inventarisasi/serah-terima-wilayah"
            className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11px] font-semibold transition"
          >
            <span>Lihat Detail</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Kiri: Tabel Rekapitulasi per FS & Kategori Item */}
        <div className="xl:col-span-6 space-y-4 min-w-0">
          <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#8FA896]">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#145E2E] text-white">
                  <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Area FS</th>
                  <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Selesai</th>
                  <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Pra Irigasi</th>
                  <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Dokumen</th>
                  <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">Total Item</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C8D7CC]">
                {byArea.map((row) => (
                  <tr key={row.area} className="hover:bg-[#F6FAF6]">
                    <td className="py-2 px-3 font-semibold text-[#26352A] whitespace-nowrap border-r border-[#C8D7CC]">
                      FS {row.area}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#145E2E] border-r border-[#C8D7CC]">
                      {row.Selesai}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#B45309] border-r border-[#C8D7CC]">
                      {row.PraIrigasi}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-bold text-[#26352A] border-r border-[#C8D7CC]">
                      {row.TotalDokumen}
                    </td>
                    <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#26352A]">
                      {row.TotalItem}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#E8F5E9] font-bold text-[#145E2E]">
                  <td className="py-2 px-3 whitespace-nowrap border-r border-[#C8D7CC]">Total PG 1</td>
                  <td className="py-2 px-3 text-right tabular-nums border-r border-[#C8D7CC]">
                    {totals.selesai}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums border-r border-[#C8D7CC]">
                    {totals.praIrigasi}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums border-r border-[#C8D7CC]">
                    {totals.totalDokumen}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums">
                    {totals.totalItem}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-xl border-[1.5px] border-[#8FA896]">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#145E2E] text-white">
                  <th className="py-2 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Kategori Diserahkan</th>
                  <th className="py-2 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Kijung</th>
                  <th className="py-2 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Lakop</th>
                  <th className="py-2 px-3 text-center font-bold whitespace-nowrap border-r border-white/20">Divisi 2</th>
                  <th className="py-2 px-3 text-center font-bold whitespace-nowrap">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C8D7CC]">
                {byKategori.map((k) => (
                  <tr key={k.kategori} className="hover:bg-[#F6FAF6]">
                    <td className="py-1.5 px-3 font-semibold text-[#26352A] whitespace-nowrap border-r border-[#C8D7CC]">
                      {k.kategori}
                    </td>
                    <td className="py-1.5 px-3 text-right tabular-nums border-r border-[#C8D7CC]">{k.Kijung}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums border-r border-[#C8D7CC]">{k.Lakop}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums border-r border-[#C8D7CC]">{k.Divisi2}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums font-bold text-[#145E2E]">{k.Total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Kanan: Grafik Batang Serah Terima FS ke Wilayah */}
        <div className="xl:col-span-6 bg-[#FAFDFB] rounded-xl border border-[#D8E5DB] p-3 sm:p-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-3">
            <p className="text-xs font-bold text-[#26352A]">
              Grafik Berita Acara Serah Terima FS ke Wilayah
            </p>
            <span className="text-[11px] text-[#737D75]">
              Form F/NS/PLT/FM/FS.08 (Semua Area)
            </span>
          </div>
          {totals.totalDokumen === 0 ? (
            <div className="h-[250px] flex flex-col items-center justify-center text-center text-xs text-[#737D75] gap-2">
              <ClipboardCheck className="h-8 w-8 text-[#8FA896]" />
              <p>Belum ada dokumen Serah Terima FS ke Wilayah yang tercatat.</p>
            </div>
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byArea} margin={{ top: 18, right: 16, left: 16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3EBE3" />
                  <XAxis
                    dataKey="area"
                    tick={{ fontSize: 12, fill: "#26352A", fontWeight: 600 }}
                    axisLine={{ stroke: "#8FA896" }}
                    tickLine={false}
                  />
                  <YAxis hide allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      fontSize: "12px",
                      borderRadius: "10px",
                      border: "1px solid #8FA896",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "6px" }} />
                  <Bar
                    dataKey="Selesai"
                    name="Selesai (Pra & After)"
                    stackId="stw"
                    fill="#00B050"
                    barSize={44}
                  >
                    <LabelList
                      dataKey="Selesai"
                      position="center"
                      fill="#FFFFFF"
                      fontSize={12}
                      fontWeight={700}
                      formatter={(v) => (Number(v) > 0 ? String(v) : "")}
                    />
                  </Bar>
                  <Bar
                    dataKey="PraIrigasi"
                    name="Pra Irigasi (Proses)"
                    stackId="stw"
                    fill="#FFC000"
                    radius={[6, 6, 0, 0]}
                    barSize={44}
                  >
                    <LabelList
                      dataKey="PraIrigasi"
                      position="center"
                      fill="#1F2937"
                      fontSize={12}
                      fontWeight={700}
                      formatter={(v) => (Number(v) > 0 ? String(v) : "")}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PosisiUnitCard({
  title,
  unitLabel,
  rows,
}: {
  title: string;
  unitLabel: string;
  rows: PosisiUnitRow[];
}) {
  const totalStay = rows.reduce((s, r) => s + r.stayDiFs, 0);
  const totalKeluar = rows.reduce((s, r) => s + r.keluarDiWilayah, 0);
  const grandTotal = rows.reduce((s, r) => s + r.total, 0);

  return (
    <div className="min-w-0 bg-[#FAFDFB] rounded-xl border-[1.5px] border-[#C8D7CC] p-3.5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <h3 className="text-xs sm:text-sm font-bold text-[#26352A] truncate">{title}</h3>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#E8F5E9] text-[#145E2E] px-2.5 py-0.5 text-[11px] font-semibold">
          Di Wilayah: {totalKeluar.toLocaleString("id-ID")} {unitLabel}
        </span>
      </div>

      <div className="h-[205px] w-full bg-white rounded-lg border border-[#E3EBE3] p-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 22, right: 8, left: 8, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3EBE3" />
            <XAxis
              dataKey="area"
              tick={{ fontSize: 11, fill: "#26352A", fontWeight: 600 }}
              axisLine={{ stroke: "#8FA896" }}
              tickLine={false}
            />
            <YAxis hide allowDecimals={false} />
            <Tooltip
              formatter={(value) => Number(value).toLocaleString("id-ID")}
              contentStyle={{
                fontSize: "11px",
                borderRadius: "8px",
                border: "1px solid #8FA896",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "10px", paddingTop: "2px" }} />
            <Bar
              dataKey="stayDiFs"
              name="Stay di FS"
              fill="#00B050"
              radius={[4, 4, 0, 0]}
              barSize={24}
            >
              <LabelList
                dataKey="stayDiFs"
                position="top"
                fill="#145E2E"
                fontSize={10}
                fontWeight={700}
                formatter={(v) => (Number(v) > 0 ? Number(v).toLocaleString("id-ID") : "")}
              />
            </Bar>
            <Bar
              dataKey="keluarDiWilayah"
              name="Keluar di Wilayah"
              fill="#FFC000"
              radius={[4, 4, 0, 0]}
              barSize={24}
            >
              <LabelList
                dataKey="keluarDiWilayah"
                position="top"
                fill="#B45309"
                fontSize={10}
                fontWeight={700}
                formatter={(v) => (Number(v) > 0 ? Number(v).toLocaleString("id-ID") : "")}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#8FA896] bg-white">
        <table className="w-full text-[11px] border-collapse">
          <thead>
            <tr className="bg-[#145E2E] text-white">
              <th className="py-2 px-2.5 text-center font-bold whitespace-nowrap border-r border-white/20">Area FS</th>
              <th className="py-2 px-2.5 text-center font-bold whitespace-nowrap border-r border-white/20">Stay FS</th>
              <th className="py-2 px-2.5 text-center font-bold whitespace-nowrap border-r border-white/20">Di Wilayah</th>
              <th className="py-2 px-2.5 text-center font-bold whitespace-nowrap">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#C8D7CC]">
            {rows.map((r) => (
              <tr key={r.area} className="hover:bg-[#F6FAF6]">
                <td className="py-1.5 px-2.5 font-semibold text-[#26352A] whitespace-nowrap border-r border-[#C8D7CC]">
                  {r.area}
                </td>
                <td className="py-1.5 px-2.5 text-right tabular-nums font-semibold text-[#145E2E] border-r border-[#C8D7CC]">
                  {r.stayDiFs.toLocaleString("id-ID")}
                </td>
                <td className="py-1.5 px-2.5 text-right tabular-nums font-semibold text-[#B45309] border-r border-[#C8D7CC]">
                  {r.keluarDiWilayah.toLocaleString("id-ID")}
                </td>
                <td className="py-1.5 px-2.5 text-right tabular-nums font-bold text-[#26352A]">
                  {r.total.toLocaleString("id-ID")}
                </td>
              </tr>
            ))}
            <tr className="bg-[#E8F5E9] font-bold text-[#145E2E]">
              <td className="py-1.5 px-2.5 border-r border-[#C8D7CC]">Total</td>
              <td className="py-1.5 px-2.5 text-right tabular-nums border-r border-[#C8D7CC]">
                {totalStay.toLocaleString("id-ID")}
              </td>
              <td className="py-1.5 px-2.5 text-right tabular-nums border-r border-[#C8D7CC]">
                {totalKeluar.toLocaleString("id-ID")}
              </td>
              <td className="py-1.5 px-2.5 text-right tabular-nums">
                {grandTotal.toLocaleString("id-ID")}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PosisiUnitFsWilayahSection({
  data,
}: {
  data?: SummaryResponse["posisiUnitFsWilayah"];
}) {
  return (
    <div className="bg-white rounded-2xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-[0_2px_10px_rgba(38,53,42,0.04)] mt-6">
      <div className="bg-[#145E2E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold tracking-wide">
            Posisi Aset: Stay di FS vs Keluar di Wilayah
          </h2>
          <p className="text-[11px] text-white/80">
            Perbandingan Engine, Irrigator, dan Pipa yang masih standby di masing-masing FS dengan yang sedang keluar di wilayah (Pra Irigasi aktif).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#00B050] border border-white/70" /> Stay di FS
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FFC000] border border-white/70" /> Keluar di Wilayah
          </span>
        </div>
      </div>

      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4 sm:gap-5">
        <PosisiUnitCard title="Engine (Unit)" unitLabel="unit" rows={data?.engine ?? []} />
        <PosisiUnitCard title="Irrigator (Unit)" unitLabel="unit" rows={data?.irrigator ?? []} />
        <PosisiUnitCard title="Pipa (Batang)" unitLabel="btg" rows={data?.pipa ?? []} />
      </div>
    </div>
  );
}

export default function InventarisasiOverviewPage() {
  const [data, setData] = useState<SummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [activeSection, setActiveSection] = useState<string>("summary-engine");
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 280);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const fetchSummary = useCallback(async (isSilent = false) => {
    if (!isSilent) setRefreshing(true);
    try {
      const res = await fetch("/api/inventarisasi/summary", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json);
        setLastUpdated(
          new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSummary();
    }, 0);
    // Sinkronisasi otomatis berkala & saat tab kembali aktif
    const interval = setInterval(() => fetchSummary(true), 15000);
    const onFocus = () => fetchSummary(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchSummary]);

  return (
    <div>
      {/* Sticky Header + Navigasi Cepat Minimalis — 2 Baris di Android & Desktop dengan Huruf Jelas */}
      <div className="sticky top-16 z-20 -mx-2.5 sm:-mx-4 lg:-mx-5 px-2.5 sm:px-4 lg:px-5 -mt-2 sm:-mt-3 pt-2 pb-2 mb-3 bg-[#F6FAF6]/95 backdrop-blur-sm border-b border-slate-200 shadow-[0_1px_6px_rgba(38,53,42,0.04)]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#26352A] truncate">
              Dashboard Inventarisasi Unit
            </h1>
            <p className="hidden md:block text-xs sm:text-sm text-[#737D75] truncate">
              Estate PG 1 &bull; Kijung, Lakop, dan Divisi 2
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {lastUpdated && (
              <span className="hidden sm:inline-flex items-center text-xs font-medium text-[#737D75] bg-white border border-[#E3EBE3] rounded-md px-2.5 py-1.5">
                {lastUpdated}
              </span>
            )}
            <button
              type="button"
              onClick={() => fetchSummary(false)}
              disabled={refreshing}
              title="Perbarui data"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1B7A3D]/30 bg-[#E8F5E9] hover:bg-[#1B7A3D] text-[#145E2E] hover:text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>Perbarui</span>
            </button>
          </div>
        </div>

        {/* Navigasi Cepat — 2 baris rapi di Android (bisa geser horizontal) & 2 baris x 5 kolom di Desktop */}
        <div className="grid grid-rows-2 grid-flow-col auto-cols-max lg:grid-rows-none lg:grid-flow-row lg:grid-cols-5 lg:auto-cols-auto gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {[
            { id: "summary-engine", label: "Summary Engine", icon: BarChart3 },
            { id: "summary-irrigator", label: "Summary Irrigator", icon: BarChart3 },
            { id: "detail-kesiapan-engine", label: "Detail Kesiapan Engine", icon: ClipboardList },
            { id: "detail-kesiapan-irrigator", label: "Detail Kesiapan Irrigator", icon: ClipboardList },
            { id: "capability-engine", label: "Capability Engine", icon: Activity },
            { id: "capability-irrigator", label: "Capability Irrigator", icon: Activity },
            { id: "rekapitulasi-pipa", label: "Rekapitulasi Pipa Irigasi", icon: Cylinder },
            { id: "kalibrasi-engine", label: "Kalibrasi Engine", icon: Gauge },
            { id: "serah-terima-wilayah", label: "Serah Terima FS ke Wilayah", icon: ClipboardCheck },
            { id: "posisi-unit-fs", label: "Stay FS vs Di Wilayah", icon: MapPin },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                title={item.label}
                className={`lg:w-full lg:min-w-0 inline-flex items-center justify-start gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-[#1B7A3D] text-white shadow-xs"
                    : "bg-white border border-slate-200 text-[#737D75] hover:text-[#26352A] hover:bg-[#E8F5E9]/60"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="lg:truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-[#E3EBE3] animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
            <Link
              href="/dashboard/inventarisasi/engine"
              className="bg-white rounded-xl border border-[#E3EBE3] p-4 hover:border-[#1F8543] transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#737D75]">Engine Ready</span>
                <div className="h-8 w-8 rounded-lg bg-[#E8F5E9] flex items-center justify-center">
                  <Cog className="h-4 w-4 text-[#1F8543]" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#26352A] mt-2">
                {data?.stats.engineReady ?? 0}{" "}
                <span className="text-xs font-medium text-[#737D75]">
                  / {data?.stats.totalEngine ?? 0}
                </span>
              </p>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0070C0] text-white px-2 py-0.5 text-[11px] font-semibold mt-1.5">
                Good: {data?.stats.engineGoodPct ?? 0}% <ArrowRight className="h-3 w-3" />
              </span>
            </Link>

            <Link
              href="/dashboard/inventarisasi/irrigator"
              className="bg-white rounded-xl border border-[#E3EBE3] p-4 hover:border-[#1F8543] transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#737D75]">Irrigator Ready</span>
                <div className="h-8 w-8 rounded-lg bg-[#E8F5E9] flex items-center justify-center">
                  <Waves className="h-4 w-4 text-[#1F8543]" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#26352A] mt-2">
                {data?.stats.irrigatorReady ?? 0}{" "}
                <span className="text-xs font-medium text-[#737D75]">
                  / {data?.stats.totalIrrigator ?? 0}
                </span>
              </p>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0070C0] text-white px-2 py-0.5 text-[11px] font-semibold mt-1.5">
                Good: {data?.stats.irrigatorGoodPct ?? 0}% <ArrowRight className="h-3 w-3" />
              </span>
            </Link>

            <Link
              href="/dashboard/inventarisasi/pipa"
              className="bg-white rounded-xl border border-[#E3EBE3] p-4 hover:border-[#1F8543] transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#737D75]">Galvanis + HDPE</span>
                <div className="h-8 w-8 rounded-lg bg-[#E8F5E9] flex items-center justify-center">
                  <Cylinder className="h-4 w-4 text-[#1F8543]" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#26352A] mt-2">
                {fmt(data?.stats.pipaBtgTotal)}
              </p>
              <span className="text-[11px] font-medium text-[#737D75]">Batang (Btg)</span>
            </Link>

            <Link
              href="/dashboard/inventarisasi/pipa"
              className="bg-white rounded-xl border border-[#E3EBE3] p-4 hover:border-[#1F8543] transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#737D75]">PE Rol Ex Irrigator</span>
                <div className="h-8 w-8 rounded-lg bg-[#E8F5E9] flex items-center justify-center">
                  <Cylinder className="h-4 w-4 text-[#2E8B4E]" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#26352A] mt-2">
                {fmt(data?.stats.peRolTotal)}
              </p>
              <span className="text-[11px] font-medium text-[#737D75]">Meter</span>
            </Link>

            <div className="bg-white rounded-xl border border-[#E3EBE3] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#737D75]">Unit FADA</span>
                <div className="h-8 w-8 rounded-lg bg-[#FFE477]/45 flex items-center justify-center">
                  <AlertCircle className="h-4 w-4 text-[#856404]" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#26352A] mt-2">
                {(data?.stats.engineFada ?? 0) + (data?.stats.irrigatorFada ?? 0)}
              </p>
              <span className="text-[11px] font-medium text-[#737D75]">
                Engine {data?.stats.engineFada ?? 0} &bull; Irrigator {data?.stats.irrigatorFada ?? 0}
              </span>
            </div>
          </div>

          {/* Legenda Indikator Warna Klasifikasi Kondisi (Good / Average / Poor / Reject) */}
          <div className="bg-white rounded-xl border border-[#E3EBE3] px-4 py-3 mb-6 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#26352A]">
              Indikator Klasifikasi Kondisi &amp; Capability Unit / Pipa:
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center justify-center rounded-md bg-[#0070C0] text-white px-3.5 py-1 min-w-[84px]">
                Good
              </span>
              <span className="inline-flex items-center justify-center rounded-md bg-[#00B050] text-white px-3.5 py-1 min-w-[84px]">
                Average
              </span>
              <span className="inline-flex items-center justify-center rounded-md bg-[#FFFF00] text-black border border-yellow-400 px-3.5 py-1 min-w-[84px]">
                Poor
              </span>
              <span className="inline-flex items-center justify-center rounded-md bg-[#FF0000] text-white px-3.5 py-1 min-w-[84px]">
                Reject
              </span>
            </div>
          </div>

          {/* Summary Engine PG1 & Summary Irrigator PG1 — Stacked Bar Charts Otomatis & Responsif */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div id="summary-engine" className="scroll-mt-48">
              <SummaryStackedChartCard
                title="Summary Engine PG1"
                readyCount={data?.stats.engineReady ?? 0}
                totalCount={data?.stats.totalEngine ?? 0}
                rows={data?.kesiapanEngine.total ?? []}
              />
            </div>
            <div id="summary-irrigator" className="scroll-mt-48">
              <SummaryStackedChartCard
                title="Summary Irrigator PG1"
                readyCount={data?.stats.irrigatorReady ?? 0}
                totalCount={data?.stats.totalIrrigator ?? 0}
                rows={data?.kesiapanIrrigator.total ?? []}
              />
            </div>
          </div>

          {/* Detail Kesiapan Engine & Irrigator — Tabel + Grafik Berdekatan */}
          <div className="grid grid-cols-1 gap-6 mb-6">
            <DetailKesiapanCard
              id="detail-kesiapan-engine"
              title="Detail Kesiapan Engine PG 1"
              readyCount={data?.stats.engineReady ?? 0}
              totalCount={data?.stats.totalEngine ?? 0}
              sections={[
                { title: "Deep Well", rows: data?.kesiapanEngine.deepWell ?? [] },
                { title: "Reservoir", rows: data?.kesiapanEngine.reservoir ?? [] },
                { title: "Total Engine", rows: data?.kesiapanEngine.total ?? [] },
              ]}
            />
            <DetailKesiapanCard
              id="detail-kesiapan-irrigator"
              title="Detail Kesiapan Irrigator PG 1"
              readyCount={data?.stats.irrigatorReady ?? 0}
              totalCount={data?.stats.totalIrrigator ?? 0}
              sections={[
                { title: "ITI", rows: data?.kesiapanIrrigator.iti ?? [] },
                { title: "BTI", rows: data?.kesiapanIrrigator.bti ?? [] },
                { title: "Total Irrigator", rows: data?.kesiapanIrrigator.total ?? [] },
              ]}
            />
          </div>

          {/* Capability Engine & Irrigator — Tabel + Grafik Cluster + Grafik Stacked (Otomatis dari Database) */}
          <div className="grid grid-cols-1 gap-6 mb-6">
            <div id="capability-engine" className="scroll-mt-48">
              <CapabilityCard
                title="Capability Engine"
                goodPct={data?.stats.engineGoodPct ?? 0}
                areaRows={data?.capabilityMatrix?.engineByArea ?? []}
                jenisRows={data?.capabilityMatrix?.engineByJenis ?? []}
                jenisHeading="Jenis Unit"
              />
            </div>
            <div id="capability-irrigator" className="scroll-mt-48">
              <CapabilityCard
                title="Capability Irrigator"
                goodPct={data?.stats.irrigatorGoodPct ?? 0}
                areaRows={data?.capabilityMatrix?.irrigatorByArea ?? []}
                jenisRows={data?.capabilityMatrix?.irrigatorByJenis ?? []}
                jenisHeading="Jenis Unit"
              />
            </div>
          </div>

          {/* Rekapitulasi Pipa Irigasi PG 1 — Full Width & Responsif */}
          <div id="rekapitulasi-pipa" className="scroll-mt-48 bg-white rounded-2xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-[0_2px_10px_rgba(38,53,42,0.04)]">
            <div className="bg-[#145E2E] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold tracking-wide">
                Rekapitulasi Pipa Irigasi PG 1
              </h2>
              <Link
                href="/dashboard/inventarisasi/pipa"
                className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1 text-[11px] font-semibold text-white transition"
              >
                Kelola Pipa &rarr;
              </Link>
            </div>
            <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-7 overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#145E2E] text-white">
                    <tr>
                      <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Area</th>
                      <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Jenis Pipa</th>
                      <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">UoM</th>
                      <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Good</th>
                      <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Average</th>
                      <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Poor</th>
                      <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Reject</th>
                      <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Grand Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.pipaDetail ?? []).map((p) => (
                      <tr key={p.id}>
                        <td className="py-1.5 px-3 font-medium text-[#26352A] bg-white border border-[#B3C6B7]">{p.area}</td>
                        <td className="py-1.5 px-3 font-semibold text-[#145E2E] bg-white border border-[#B3C6B7]">{p.jenisPipa}</td>
                        <td className="py-1.5 px-2.5 text-[#737D75] bg-white border border-[#B3C6B7]">{p.satuan}</td>
                        <td className="py-1.5 px-2.5 text-right bg-[#D6ECFF] text-[#004E8C] font-bold border border-[#B3C6B7]">{fmt(p.good)}</td>
                        <td className="py-1.5 px-2.5 text-right bg-[#D5F5E3] text-[#006B30] font-bold border border-[#B3C6B7]">{fmt(p.average)}</td>
                        <td className="py-1.5 px-2.5 text-right bg-[#FFF8B8] text-[#6E5200] font-bold border border-[#B3C6B7]">{fmt(p.poor)}</td>
                        <td className="py-1.5 px-2.5 text-right bg-[#FFD6D6] text-[#B91C1C] font-bold border border-[#B3C6B7]">{fmt(p.reject)}</td>
                        <td className="py-1.5 px-3 text-right font-bold bg-white border border-[#B3C6B7]">{fmt(p.grandTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="xl:col-span-5 overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#145E2E] text-white">
                    <tr>
                      <th className="py-2.5 px-3 text-center font-semibold border border-[#2B7A46]">Total Jenis Pipa</th>
                      <th className="py-2.5 px-2.5 text-center font-semibold border border-[#2B7A46]">UoM</th>
                      <th className="py-2.5 px-2.5 text-center font-semibold border border-[#2B7A46]">Good</th>
                      <th className="py-2.5 px-2.5 text-center font-semibold border border-[#2B7A46]">Average</th>
                      <th className="py-2.5 px-2.5 text-center font-semibold border border-[#2B7A46]">Poor</th>
                      <th className="py-2.5 px-2.5 text-center font-semibold border border-[#2B7A46]">Reject</th>
                      <th className="py-2.5 px-3 text-center font-semibold border border-[#2B7A46]">Grand Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.pipaByJenis ?? []).map((p) => (
                      <tr key={p.jenisPipa}>
                        <td className="py-2 px-3 font-semibold text-[#26352A] bg-white border border-[#B3C6B7]">{p.jenisPipa}</td>
                        <td className="py-2 px-2.5 text-[#737D75] bg-white border border-[#B3C6B7]">{p.satuan}</td>
                        <td className="py-2 px-2.5 text-right bg-[#D6ECFF] text-[#004E8C] font-bold border border-[#B3C6B7]">{fmt(p.good)}</td>
                        <td className="py-2 px-2.5 text-right bg-[#D5F5E3] text-[#006B30] font-bold border border-[#B3C6B7]">{fmt(p.average)}</td>
                        <td className="py-2 px-2.5 text-right bg-[#FFF8B8] text-[#6E5200] font-bold border border-[#B3C6B7]">{fmt(p.poor)}</td>
                        <td className="py-2 px-2.5 text-right bg-[#FFD6D6] text-[#B91C1C] font-bold border border-[#B3C6B7]">{fmt(p.reject)}</td>
                        <td className="py-2 px-3 text-right font-bold bg-white border border-[#B3C6B7]">{fmt(p.grandTotal)}</td>
                      </tr>
                    ))}
                    {(() => {
                      const galv = (data?.pipaByJenis ?? []).find((x) => x.jenisPipa === "Galvanis");
                      const hdpe = (data?.pipaByJenis ?? []).find((x) => x.jenisPipa === "HDPE");
                      const good = (galv?.good ?? 0) + (hdpe?.good ?? 0);
                      const avg = (galv?.average ?? 0) + (hdpe?.average ?? 0);
                      const poor = (galv?.poor ?? 0) + (hdpe?.poor ?? 0);
                      const rej = (galv?.reject ?? 0) + (hdpe?.reject ?? 0);
                      const total = good + avg + poor + rej;
                      const hdpePct = total > 0 ? (((hdpe?.grandTotal ?? 0) / total) * 100).toFixed(1) : "0.0";
                      return (
                        <tr className="font-bold">
                          <td className="py-2 px-3 text-[#145E2E] bg-[#E8F5E9] border border-[#9AB2A0]">
                            Galvanis + HDPE <span className="text-[10px] font-semibold text-[#1B7A3D]">(HDPE {hdpePct}%)</span>
                          </td>
                          <td className="py-2 px-2.5 text-[#26352A] bg-[#E8F5E9] border border-[#9AB2A0]">Btg</td>
                          <td className="py-2 px-2.5 text-right bg-[#BFE0FF] text-[#003E70] border border-[#9AB2A0]">{fmt(good)}</td>
                          <td className="py-2 px-2.5 text-right bg-[#BCECCF] text-[#005726] border border-[#9AB2A0]">{fmt(avg)}</td>
                          <td className="py-2 px-2.5 text-right bg-[#FFF08A] text-[#5C4400] border border-[#9AB2A0]">{fmt(poor)}</td>
                          <td className="py-2 px-2.5 text-right bg-[#FFC2C2] text-[#991B1B] border border-[#9AB2A0]">{fmt(rej)}</td>
                          <td className="py-2 px-3 text-right bg-[#E8F5E9] text-[#26352A] border border-[#9AB2A0]">{fmt(total)}</td>
                        </tr>
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Rekap Tipe Engine, Cover Unit, % Ketersediaan Pipa, & % Kalibrasi Engine */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            {/* Rekap per Tipe Engine + Cover Unit */}
            <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
              <h2 className="text-sm font-bold text-[#26352A] mb-3">
                Rekap Tipe Engine & Cover Unit (Ready)
              </h2>
              <div className="overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896] mb-4">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#145E2E] text-white">
                    <tr>
                      <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Engine</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">Kijung</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">Lakop</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">Div 2</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.engineByTipe ?? []).map((t) => (
                      <tr key={t.tipe} className="hover:bg-[#F6FAF6]">
                        <td className="py-1.5 px-3 font-semibold text-[#145E2E] border border-[#B3C6B7]">{t.tipe}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums border border-[#B3C6B7]">{t.Kijung}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums border border-[#B3C6B7]">{t.Lakop}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums border border-[#B3C6B7]">{t.Divisi2}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums font-bold bg-[#E8F5E9]/40 border border-[#B3C6B7]">{t.Total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="xl:col-span-5 overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#145E2E] text-white">
                    <tr>
                      <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Cover Unit</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">Kijung</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">Lakop</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">Div 2</th>
                      <th className="py-2 px-2 text-center font-semibold border border-[#2B7A46]">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.coverUnit ?? []).map((c) => (
                      <tr key={c.sumberAir}>
                        <td className="py-1.5 px-3 font-semibold border border-[#B3C6B7]">{c.sumberAir}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums border border-[#B3C6B7]">{c.Kijung}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums border border-[#B3C6B7]">{c.Lakop}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums border border-[#B3C6B7]">{c.Divisi2}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums font-bold text-[#145E2E] bg-[#E8F5E9]/40 border border-[#B3C6B7]">{c.persen}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* % Ketersediaan Pipa yg Bisa Digunakan */}
            <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
              <h2 className="text-sm font-bold text-[#26352A] mb-3">
                % Ketersediaan Pipa Dapat Digunakan
              </h2>
              <div className="xl:col-span-5 overflow-x-auto rounded-lg border-[1.5px] border-[#8FA896]">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#145E2E] text-white">
                    <tr>
                      <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Area</th>
                      <th className="py-2 px-3 text-center font-semibold border border-[#2B7A46]">Jenis</th>
                      <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Good-Avg</th>
                      <th className="py-2 px-2.5 text-center font-semibold border border-[#2B7A46]">Good-Poor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.pipaUsability ?? []).map((u, idx) => (
                      <tr
                        key={`${u.area}-${u.jenisPipa}-${idx}`}
                        className={u.area === "Total" ? "bg-[#E8F5E9] font-bold" : "hover:bg-[#F6FAF6]"}
                      >
                        <td className="py-1.5 px-3 font-medium border border-[#B3C6B7]">{u.area}</td>
                        <td className="py-1.5 px-3 border border-[#B3C6B7]">{u.jenisPipa}</td>
                        <td className="py-1.5 px-2.5 text-right tabular-nums bg-[#D6ECFF] text-[#004E8C] font-bold border border-[#B3C6B7]">
                          {u.goodAveragePct}%
                        </td>
                        <td className="py-1.5 px-2.5 text-right tabular-nums bg-[#D5F5E3] text-[#006B30] font-semibold border border-[#B3C6B7]">{u.goodPoorPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>

          {/* Kalibrasi Engine — Tabel + Donut per Area (Otomatis dari Database) */}
          <div id="kalibrasi-engine" className="scroll-mt-48">
            <KalibrasiEngineSection
              deepWell={data?.kalibrasiSummary?.deepWell ?? []}
              reservoir={data?.kalibrasiSummary?.reservoir ?? []}
              total={data?.kalibrasiSummary?.total ?? []}
            />
          </div>

          {/* Serah Terima FS ke Wilayah — Grafik + Tabel Rekapitulasi (Semua Area & Role) */}
          <div id="serah-terima-wilayah" className="scroll-mt-48">
            <SerahTerimaWilayahSection data={data?.serahTerimaWilayah} />
          </div>

          {/* Posisi Aset: Stay di FS vs Keluar di Wilayah (Engine, Irrigator, Pipa) */}
          <div id="posisi-unit-fs" className="scroll-mt-48">
            <PosisiUnitFsWilayahSection data={data?.posisiUnitFsWilayah} />
          </div>
        </>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Kembali ke atas"
          title="Kembali ke atas"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 rounded-full bg-[#145E2E] hover:bg-[#1B7A3D] text-white px-3.5 py-2.5 text-xs font-semibold shadow-[0_6px_20px_rgba(20,94,46,0.35)] border border-white/20 transition cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" />
          <span className="hidden sm:inline">Ke Atas</span>
        </button>
      )}
    </div>
  );
}
