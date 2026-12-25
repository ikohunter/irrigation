"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Plus, Search, Download, FileText, Printer, X } from "lucide-react";
import { InventarisasiStickyHeader } from "@/components/inventarisasi/InventarisasiTabs";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";
import { formatDateID } from "@/lib/utils";

interface Wilayah {
  id: number;
  kode: string;
}

interface EngineOpt {
  id: number;
  kodeUnit: string;
  tipe: string;
  merek?: string;
  tahunPerolehan?: number | null;
  sumberAir: string | null;
  wilayahId: number;
}

interface IrrigatorOpt {
  id: number;
  kodeUnit: string;
  tipe: string;
  panjangPe?: string | null;
  wilayahId: number;
}

interface KalibrasiEngineRow {
  id: number;
  tanggalKalibrasi: string;
  engine: {
    id: number;
    kodeUnit: string;
    tipe: string;
    merek?: string | null;
    tahunPerolehan?: number | null;
    sumberAir?: string | null;
  };
  irrigator: {
    id: number;
    kodeUnit: string;
    tipe?: string | null;
    panjangPe?: string | null;
  } | null;
  wilayah: { id: number; kode: string; nama?: string };
  sumberAir: string | null;
  lokasiSumberAir: string | null;
  jumlahPipa: number | null;
  pipaPeMeter: string | number | null;
  kedalamanSumur: string | number | null;
  jarakEngIrigator: string | number | null;
  jarakIrigatorGun: string | number | null;
  putaranEngineRpm: number | null;
  speckPompa: string | null;
  tekananHoseBar: string | number | null;
  pressureNozzle: string | number | null;
  ukuranNozzleInch: string | null;
  lebarKiri: string | number | null;
  lebarKanan: string | number | null;
  awal1: string | number | null;
  akhir1: string | number | null;
  waktu1: string | number | null;
  waktuTempuh1: string | number | null;
  awal2: string | number | null;
  akhir2: string | number | null;
  waktu2: string | number | null;
  waktuTempuh2: string | number | null;
  awal3: string | number | null;
  akhir3: string | number | null;
  waktu3: string | number | null;
  waktuTempuh3: string | number | null;
  solarPerJam: string | number | null;
  rerataVolume: string | number | null;
  rerataWaktu: string | number | null;
  detikPerM3: string | number | null;
  rerataWaktuTempuh: string | number | null;
  debitAirM3Jam: string | number | null;
  kecepatanPeMJam: string | number | null;
  lamaSiramJam: string | number | null;
  volumeSiramM3: string | number | null;
  tebalSiramMm: string | number | null;
  username: string | null;
}

function nVal(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const num = Number(v);
  return Number.isNaN(num) ? null : num;
}

function fmtNum(v: string | number | null | undefined, digits = 2): string {
  const num = nVal(v);
  if (num === null) return "-";
  return num.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

function computeUsia(tahunPerolehan?: number | null): string {
  if (!tahunPerolehan) return "-";
  const usia = new Date().getFullYear() - tahunPerolehan;
  return usia >= 0 ? `${usia} Tahun (${tahunPerolehan})` : String(tahunPerolehan);
}

export default function KalibrasiEnginePage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";
  const userWilayahId = session?.user?.wilayahId ?? null;
  const isAreaUser = session?.user?.role === "USER" && Boolean(userWilayahId);

  const [rows, setRows] = useState<KalibrasiEngineRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [engines, setEngines] = useState<EngineOpt[]>([]);
  const [irrigators, setIrrigators] = useState<IrrigatorOpt[]>([]);
  const [search, setSearch] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggalKalibrasi: new Date().toISOString().slice(0, 10),
    engineId: "",
    wilayahId: "",
    irrigatorId: "",
    sumberAir: "Reservoir",
    lokasiSumberAir: "",
    jumlahPipa: "",
    pipaPeMeter: "",
    kedalamanSumur: "",
    jarakEngIrigator: "",
    jarakIrigatorGun: "",
    putaranEngineRpm: "",
    speckPompa: "",
    tekananHoseBar: "",
    pressureNozzle: "",
    ukuranNozzleInch: '25"',
    lebarKiri: "",
    lebarKanan: "",
    flowMeter: "",
    awal1: "",
    akhir1: "",
    waktu1: "",
    waktuTempuh1: "",
    awal2: "",
    akhir2: "",
    waktu2: "",
    waktuTempuh2: "",
    awal3: "",
    akhir3: "",
    waktu3: "",
    waktuTempuh3: "",
    solarPerJam: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        ...(search ? { search } : {}),
        ...(isAreaUser && userWilayahId
          ? { wilayahId: String(userWilayahId) }
          : filterWilayah
          ? { wilayahId: filterWilayah }
          : {}),
      });
      const res = await fetch(`/api/inventarisasi/kalibrasi-engine?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
    } catch {
      showToast("Gagal memuat data kalibrasi engine.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, filterWilayah, isAreaUser, userWilayahId, showToast]);

  useEffect(() => {
    Promise.all([
      fetch("/api/wilayah").then((r) => r.json()),
      fetch("/api/inventarisasi/engine?limit=200").then((r) => r.json()),
      fetch("/api/inventarisasi/irrigator?limit=200").then((r) => r.json()),
    ]).then(([w, e, i]) => {
      setWilayahList(w.data ?? []);
      setEngines(e.data ?? []);
      setIrrigators(i.data ?? []);
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  // Preview Perhitungan Otomatis sesuai Form F/FS/OFS/C.0
  const trialVol = (a: string, b: string) =>
    a !== "" && b !== "" && Number(b) >= Number(a) ? Number(b) - Number(a) : null;
  const v1 = trialVol(form.awal1, form.akhir1);
  const v2 = trialVol(form.awal2, form.akhir2);
  const v3 = trialVol(form.awal3, form.akhir3);
  const vols = [v1, v2, v3].filter((v): v is number => v !== null);
  const wkts = [form.waktu1, form.waktu2, form.waktu3]
    .filter((v) => v !== "" && Number(v) > 0)
    .map(Number);
  const tmps = [form.waktuTempuh1, form.waktuTempuh2, form.waktuTempuh3]
    .filter((v) => v !== "" && Number(v) > 0)
    .map(Number);

  const rVol = vols.length ? vols.reduce((a, b) => a + b, 0) / vols.length : 0;
  const rWkt = wkts.length ? wkts.reduce((a, b) => a + b, 0) / wkts.length : 0;
  const rTmp = tmps.length ? tmps.reduce((a, b) => a + b, 0) / tmps.length : 0;
  const debit = rVol > 0 && rWkt > 0 ? (rVol / rWkt) * 3600 : 0;
  const kecPe = rTmp > 0 ? 3600 / rTmp : 0;
  const lamaSiram = kecPe > 0 ? 139 / kecPe : 0;
  const volumeSiram = debit > 0 && lamaSiram > 0 ? debit * lamaSiram : 0;
  const tebal = volumeSiram > 0 ? volumeSiram / 10 : 0;
  const lebarTotal = (Number(form.lebarKiri) || 0) + (Number(form.lebarKanan) || 0);

  const selectedEngine = engines.find((e) => String(e.id) === form.engineId) ?? null;

  const handleEngineSelect = (engIdStr: string) => {
    const found = engines.find((e) => String(e.id) === engIdStr);
    setForm((prev) => ({
      ...prev,
      engineId: engIdStr,
      ...(found
        ? {
            sumberAir: found.sumberAir || "Reservoir",
            ...(isAdmin || !userWilayahId ? { wilayahId: String(found.wilayahId) } : {}),
          }
        : {}),
    }));
  };

  const handleIrrigatorSelect = (irrIdStr: string) => {
    const found = irrigators.find((i) => String(i.id) === irrIdStr);
    const parsedPe = found?.panjangPe ? parseFloat(found.panjangPe) : NaN;
    setForm((prev) => ({
      ...prev,
      irrigatorId: irrIdStr,
      ...(found && !Number.isNaN(parsedPe) ? { pipaPeMeter: String(parsedPe) } : {}),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const n = (v: string) => (v === "" ? null : Number(v));
      const res = await fetch("/api/inventarisasi/kalibrasi-engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggalKalibrasi: form.tanggalKalibrasi,
          engineId: Number(form.engineId),
          wilayahId: Number(form.wilayahId),
          irrigatorId: n(form.irrigatorId),
          sumberAir: form.sumberAir,
          lokasiSumberAir: form.lokasiSumberAir || null,
          jumlahPipa: n(form.jumlahPipa),
          pipaPeMeter: n(form.pipaPeMeter),
          kedalamanSumur: n(form.kedalamanSumur),
          jarakEngIrigator: n(form.jarakEngIrigator),
          jarakIrigatorGun: n(form.jarakIrigatorGun),
          putaranEngineRpm: n(form.putaranEngineRpm),
          speckPompa: form.speckPompa || null,
          tekananHoseBar: n(form.tekananHoseBar),
          pressureNozzle: n(form.pressureNozzle),
          ukuranNozzleInch: form.ukuranNozzleInch || null,
          lebarKiri: n(form.lebarKiri),
          lebarKanan: n(form.lebarKanan),
          flowMeter: form.flowMeter || null,
          awal1: n(form.awal1),
          akhir1: n(form.akhir1),
          waktu1: n(form.waktu1),
          waktuTempuh1: n(form.waktuTempuh1),
          awal2: n(form.awal2),
          akhir2: n(form.akhir2),
          waktu2: n(form.waktu2),
          waktuTempuh2: n(form.waktuTempuh2),
          awal3: n(form.awal3),
          akhir3: n(form.akhir3),
          waktu3: n(form.waktu3),
          waktuTempuh3: n(form.waktuTempuh3),
          solarPerJam: n(form.solarPerJam),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast("Kalibrasi Engine tersimpan & status Engine otomatis menjadi Sudah.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const printLaporanKalibrasi = (r: KalibrasiEngineRow) => {
    const win = window.open("", "_blank", "width=1000,height=850");
    if (!win) return;

    const t1 = nVal(r.akhir1) !== null && nVal(r.awal1) !== null ? Number(r.akhir1) - Number(r.awal1) : null;
    const t2 = nVal(r.akhir2) !== null && nVal(r.awal2) !== null ? Number(r.akhir2) - Number(r.awal2) : null;
    const t3 = nVal(r.akhir3) !== null && nVal(r.awal3) !== null ? Number(r.akhir3) - Number(r.awal3) : null;
    const sumVol = [t1, t2, t3].filter((v): v is number => v !== null).reduce((a, b) => a + b, 0);
    const sumWkt = [nVal(r.waktu1), nVal(r.waktu2), nVal(r.waktu3)].filter((v): v is number => v !== null).reduce((a, b) => a + b, 0);
    const lebarTotalRow =
      nVal(r.lebarKiri) !== null || nVal(r.lebarKanan) !== null
        ? (nVal(r.lebarKiri) ?? 0) + (nVal(r.lebarKanan) ?? 0)
        : null;
    const volLiter = nVal(r.volumeSiramM3) !== null ? Number(r.volumeSiramM3) * 1000 : null;
    const nz = r.ukuranNozzleInch || "";

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Kalibrasi Irigasi - ${r.engine.kodeUnit}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  html, body { background: #e5e7eb; margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 9.5px; }
  .no-print { width: 210mm; max-width: calc(100% - 24px); margin: 12px auto 0; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .no-print-btn { background: #145E2E; color: #fff; border: none; border-radius: 6px; padding: 7px 14px; font-size: 11px; font-weight: bold; cursor: pointer; }
  .sheet { width: 210mm; min-height: 297mm; margin: 10px auto 20px; background: #ffffff; padding: 10mm; box-sizing: border-box; box-shadow: 0 4px 20px rgba(0,0,0,0.12); }
  table { border-collapse: collapse; width: 100%; }
  .header-table td { border: 1px solid #374151; padding: 5px 7px; vertical-align: middle; }
  .section-grid { display: grid; grid-template-columns: 1.15fr 0.9fr 1.1fr; gap: 8px; margin-top: 8px; }
  .info-box table td { padding: 2px 4px; border-bottom: 1px solid #d1d5db; font-size: 9px; }
  .info-title { font-weight: bold; font-size: 10px; border-bottom: 2px solid #145E2E; padding-bottom: 2px; margin-bottom: 3px; color: #145E2E; }
  .data-table th, .data-table td { border: 1px solid #374151; padding: 3px 4px; font-size: 9px; }
  .data-table th { background: #145E2E; color: #ffffff; text-align: center; }
  .summary-table th, .summary-table td { border: 1px solid #374151; padding: 2.5px 2px; font-size: 7.5px; line-height: 1.25; }
  .summary-table th { background: #145E2E; color: #ffffff; text-align: center; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .calc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
  .calc-box { border: 1px solid #374151; padding: 5px 7px; background: #f8faf8; font-size: 9px; }
  .summary-title { text-align: center; font-weight: bold; font-size: 10.5px; margin: 10px 0 4px; padding: 3px; border: 1px solid #374151; background: #e8f5e9; color: #145E2E; }
  .ttd-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; text-align: center; font-size: 9px; }
  .ttd-space { height: 42px; }
  @media print {
    html, body { background: #ffffff; }
    .no-print { display: none !important; }
    .sheet { width: 100%; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <span style="font-size:11px;font-weight:bold;color:#145E2E;">Pratinjau Cetak A4 Vertikal (Portrait) &bull; F/FS/OFS/C.0</span>
    <button type="button" class="no-print-btn" onclick="window.print()">Cetak / Simpan PDF (A4 Vertikal)</button>
  </div>
  <div class="sheet">
  <table class="header-table">
    <tr>
      <td style="width: 28%;">
        <div style="display:flex;align-items:center;gap:8px;">
          <img src="${window.location.origin}/images/ggf-logo.png" alt="GGF" style="height:34px;object-fit:contain;" />
          <div>
            <div style="font-weight:bold;font-size:10px;">PT. Great Giant Foods</div>
            <div style="font-size:8.5px;color:#4b5563;">Field Support Dept &bull; Area ${r.wilayah.kode}</div>
            <div style="font-size:8.5px;color:#4b5563;">Terbanggi Besar Lampung Tengah</div>
          </div>
        </div>
      </td>
      <td style="text-align:center;">
        <div style="font-size:14px;font-weight:bold;letter-spacing:0.4px;">LAPORAN KALIBRASI IRIGASI</div>
        <div style="font-size:10px;margin-top:3px;">Tanggal Kalibrasi: <strong>${formatDateID(r.tanggalKalibrasi)}</strong></div>
      </td>
      <td style="width: 24%; font-size: 9px;">
        <div><strong>Doc. No.</strong> : F/FS/OFS/C.0</div>
        <div><strong>Revisi</strong> : 0</div>
        <div><strong>Date</strong> : 09 Jul 2024</div>
      </td>
    </tr>
  </table>

  <div class="section-grid">
    <div class="info-box">
      <div class="info-title">PIPA</div>
      <table>
        <tr><td>Jumlah Pipa terpasang</td><td class="num"><strong>${r.jumlahPipa ?? "-"}</strong> pcs</td></tr>
        <tr><td>Pipa PE terpasang</td><td class="num"><strong>${fmtNum(r.pipaPeMeter, 0)}</strong> m</td></tr>
        <tr><td>Jarak Engine ke Irigator</td><td class="num"><strong>${fmtNum(r.jarakEngIrigator, 0)}</strong> m</td></tr>
        <tr><td>Jarak Irigator ke Troly Gun</td><td class="num"><strong>${fmtNum(r.jarakIrigatorGun, 0)}</strong> m</td></tr>
        <tr><td>Lokasi Sumur / Sumber</td><td class="num"><strong>${r.lokasiSumberAir || r.sumberAir || "-"}</strong></td></tr>
        <tr><td>Kedalaman Sumur</td><td class="num"><strong>${fmtNum(r.kedalamanSumur, 1)}</strong> m</td></tr>
      </table>
    </div>
    <div class="info-box">
      <div class="info-title">ENGINE</div>
      <table>
        <tr><td>Kode</td><td class="num"><strong>${r.engine.kodeUnit}</strong></td></tr>
        <tr><td>Jenis</td><td class="num"><strong>${r.engine.tipe}</strong></td></tr>
        <tr><td>Usia</td><td class="num"><strong>${computeUsia(r.engine.tahunPerolehan)}</strong></td></tr>
        <tr><td>RPM</td><td class="num"><strong>${r.putaranEngineRpm ?? "-"}</strong></td></tr>
        <tr><td>Speck Pompa</td><td class="num"><strong>${r.speckPompa || "-"}</strong></td></tr>
      </table>
    </div>
    <div class="info-box">
      <div class="info-title">IRIGATOR</div>
      <table>
        <tr><td>Kode</td><td class="num"><strong>${r.irrigator?.kodeUnit || "-"}</strong></td></tr>
        <tr><td>Pressure</td><td class="num"><strong>${fmtNum(r.tekananHoseBar, 1)}</strong> Bar</td></tr>
        <tr><td>Jenis Nozzle</td><td class="num"><strong>${nz || "-"}</strong> (22" / 25" / 30")</td></tr>
        <tr><td>Pressure Nozzle</td><td class="num"><strong>${fmtNum(r.pressureNozzle, 1)}</strong></td></tr>
        <tr><td>Lebar Siram (Total)</td><td class="num"><strong>${fmtNum(lebarTotalRow, 1)}</strong> m</td></tr>
        <tr><td>Kiri / Kanan</td><td class="num"><strong>${fmtNum(r.lebarKiri, 1)}</strong> m / <strong>${fmtNum(r.lebarKanan, 1)}</strong> m</td></tr>
      </table>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:12px;margin-top:12px;">
    <div>
      <div style="font-weight:bold;margin-bottom:4px;">*Pengukuran Debit Air (Flowmeter)</div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Ulangan</th>
            <th>Awal (M3)</th>
            <th>Akhir (M3)</th>
            <th>Total (M3)</th>
            <th>Waktu (Detik)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td style="text-align:center;">1</td><td class="num">${fmtNum(r.awal1)}</td><td class="num">${fmtNum(r.akhir1)}</td><td class="num">${fmtNum(t1)}</td><td class="num">${fmtNum(r.waktu1)}</td></tr>
          <tr><td style="text-align:center;">2</td><td class="num">${fmtNum(r.awal2)}</td><td class="num">${fmtNum(r.akhir2)}</td><td class="num">${fmtNum(t2)}</td><td class="num">${fmtNum(r.waktu2)}</td></tr>
          <tr><td style="text-align:center;">3</td><td class="num">${fmtNum(r.awal3)}</td><td class="num">${fmtNum(r.akhir3)}</td><td class="num">${fmtNum(t3)}</td><td class="num">${fmtNum(r.waktu3)}</td></tr>
          <tr style="font-weight:bold;background:#f3f4f6;"><td colspan="3">Total</td><td class="num">${fmtNum(sumVol)}</td><td class="num">${fmtNum(sumWkt)}</td></tr>
          <tr style="font-weight:bold;background:#e8f5e9;"><td colspan="3">Rerata (M3 &amp; S1)</td><td class="num">${fmtNum(r.rerataVolume)} M3</td><td class="num">${fmtNum(r.rerataWaktu)} S1</td></tr>
        </tbody>
      </table>
    </div>
    <div>
      <div style="font-weight:bold;margin-bottom:4px;">*Pengukuran Kecepatan PE</div>
      <table class="data-table">
        <thead>
          <tr>
            <th>Ulangan</th>
            <th>Jarak Tempuh</th>
            <th>Waktu (Detik)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td style="text-align:center;">1</td><td class="num">1 Meter</td><td class="num">${fmtNum(r.waktuTempuh1)}</td></tr>
          <tr><td style="text-align:center;">2</td><td class="num">1 Meter</td><td class="num">${fmtNum(r.waktuTempuh2)}</td></tr>
          <tr><td style="text-align:center;">3</td><td class="num">1 Meter</td><td class="num">${fmtNum(r.waktuTempuh3)}</td></tr>
          <tr style="font-weight:bold;background:#e8f5e9;"><td>Rata-rata</td><td class="num">1 m</td><td class="num">${fmtNum(r.rerataWaktuTempuh)} S2</td></tr>
        </tbody>
      </table>
      <div class="calc-box" style="margin-top:6px;">
        <strong>Kecepatan (V):</strong> (1 m / ${fmtNum(r.rerataWaktuTempuh)} S2) &times; 3.600 = <strong>${fmtNum(r.kecepatanPeMJam)} Mtr/Jam</strong>
      </div>
    </div>
  </div>

  <div class="calc-grid">
    <div class="calc-box">
      <div><strong>1. Debit Air (Db):</strong> (${fmtNum(r.rerataVolume)} M3 / ${fmtNum(r.rerataWaktu)} S1) &times; 3.600 = <strong>${fmtNum(r.debitAirM3Jam)} m3/jam</strong></div>
      <div style="margin-top:4px;"><strong>2. Lama Siram (J):</strong> 139 / ${fmtNum(r.kecepatanPeMJam)} V = <strong>${fmtNum(r.lamaSiramJam)} Jam</strong></div>
    </div>
    <div class="calc-box">
      <div><strong>3. Volume Siram (Vs):</strong> ${fmtNum(r.debitAirM3Jam)} Db &times; ${fmtNum(r.lamaSiramJam)} J = <strong>${fmtNum(r.volumeSiramM3)} m3</strong></div>
      <div style="margin-top:4px;"><strong>4. Tebal Siram:</strong> ${fmtNum(r.volumeSiramM3)} Vs / 10 = <strong>${fmtNum(r.tebalSiramMm)} mm</strong></div>
    </div>
  </div>

  <div class="summary-title">Summary Pengukuran Kalibrasi Irigasi</div>
  <table class="summary-table">
    <thead>
      <tr>
        <th>Tgl Kalibrasi</th>
        <th>Engine</th>
        <th>Irigator</th>
        <th>Kedalaman Sumur (m)</th>
        <th>Jml Pipa (btg)</th>
        <th>Jarak Eng-Irr (m)</th>
        <th>Jarak Irr-Gun (m)</th>
        <th>RPM</th>
        <th>Tekanan (Bar)</th>
        <th>Debit (m3/jam)</th>
        <th>Kec. PE (m/jam)</th>
        <th>Vol Siram (liter)</th>
        <th>Jarak/Ha (m)</th>
        <th>Tebal (mm)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${formatDateID(r.tanggalKalibrasi)}</td>
        <td><strong>${r.engine.kodeUnit}</strong></td>
        <td>${r.irrigator?.kodeUnit || "-"}</td>
        <td class="num">${fmtNum(r.kedalamanSumur, 1)}</td>
        <td class="num">${r.jumlahPipa ?? "-"}</td>
        <td class="num">${fmtNum(r.jarakEngIrigator, 0)}</td>
        <td class="num">${fmtNum(r.jarakIrigatorGun, 0)}</td>
        <td class="num">${r.putaranEngineRpm ?? "-"}</td>
        <td class="num">${fmtNum(r.tekananHoseBar, 1)}</td>
        <td class="num"><strong>${fmtNum(r.debitAirM3Jam)}</strong></td>
        <td class="num"><strong>${fmtNum(r.kecepatanPeMJam)}</strong></td>
        <td class="num">${fmtNum(volLiter, 0)}</td>
        <td class="num">139</td>
        <td class="num"><strong>${fmtNum(r.tebalSiramMm)}</strong></td>
      </tr>
    </tbody>
  </table>

  <div style="margin-top:10px;font-size:9.5px;">Terbanggi Besar, ${formatDateID(r.tanggalKalibrasi)}</div>
  <div class="ttd-grid">
    <div><div>Dilakukan oleh,</div><div class="ttd-space"></div><div><strong>${r.username || "...................."}</strong></div><div>Mekanik / Kalibrator/Observer</div></div>
    <div><div>Diperiksa oleh,</div><div class="ttd-space"></div><div><strong>....................</strong></div><div>Foreman / Mandor Irigasi</div></div>
    <div><div>Disetujui oleh,</div><div class="ttd-space"></div><div><strong>....................</strong></div><div>Kasie FS / Kawil</div></div>
    <div><div>Mengetahui,</div><div class="ttd-space"></div><div><strong>....................</strong></div><div>Ka. Bag PM</div></div>
  </div>

  <table class="data-table" style="width:280px;margin-top:14px;">
    <thead>
      <tr>
        <th rowspan="2">SOLAR (L/Jam)</th>
        <th colspan="3">COVERAGE SIRAM</th>
      </tr>
      <tr>
        <th>25"</th>
        <th>27"</th>
        <th>30"</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="num"><strong>${fmtNum(r.solarPerJam, 1)}</strong></td>
        <td style="text-align:center;">${nz.includes("25") ? "&#10003;" : ""}</td>
        <td style="text-align:center;">${nz.includes("27") ? "&#10003;" : ""}</td>
        <td style="text-align:center;">${nz.includes("30") ? "&#10003;" : ""}</td>
      </tr>
    </tbody>
  </table>
  </div>
</body>
</html>`);
    win.document.close();
    setTimeout(() => win.print(), 350);
  };

  const allowedEngines = engines.filter(
    (e) => isAdmin || !userWilayahId || e.wilayahId === userWilayahId
  );
  const allowedIrrigators = irrigators.filter(
    (i) => isAdmin || !userWilayahId || i.wilayahId === userWilayahId
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-82px)] sm:h-[calc(100dvh-90px)] overflow-hidden">
      <InventarisasiStickyHeader
        title="Laporan & Kalibrasi Irigasi (F/FS/OFS/C.0)"
        subtitle="Terintegrasi dengan data Engine, Irrigator, Pipa, dan akun Area untuk hitung otomatis Debit, Kecepatan PE, Volume, dan Tebal Siram."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  rows.map((r) => ({
                    "Tanggal Kalibrasi": formatDateID(r.tanggalKalibrasi),
                    Engine: r.engine.kodeUnit,
                    Irigator: r.irrigator?.kodeUnit || "-",
                    Area: r.wilayah.kode,
                    "Kedalaman Sumur (m)": r.kedalamanSumur ?? "-",
                    "Jumlah Pipa (btg)": r.jumlahPipa ?? "-",
                    "Jarak Eng-Irr (m)": r.jarakEngIrigator ?? "-",
                    "Jarak Irr-Gun (m)": r.jarakIrigatorGun ?? "-",
                    RPM: r.putaranEngineRpm ?? "-",
                    "Tekanan (Bar)": r.tekananHoseBar ?? "-",
                    "Debit Air (m3/Jam)": r.debitAirM3Jam ?? "-",
                    "Kecepatan PE (m/jam)": r.kecepatanPeMJam ?? "-",
                    "Lama Siram (Jam)": r.lamaSiramJam ?? "-",
                    "Volume Siram (m3)": r.volumeSiramM3 ?? "-",
                    "Tebal Siram (mm)": r.tebalSiramMm ?? "-",
                    "Solar /Jam (L)": r.solarPerJam ?? "-",
                    Petugas: r.username || "-",
                  })),
                  "KalibrasiEngine",
                  "laporan-kalibrasi-irigasi-pg1"
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3EBE3] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#1B7A3D]" />
              Ekspor Excel
            </button>
            <button
              type="button"
              onClick={() =>
                exportToPDF({
                  title: "Summary Pengukuran Kalibrasi Irigasi (F/FS/OFS/C.0) – Estate PG 1",
                  headers: [
                    "Tgl Kalibrasi",
                    "Engine",
                    "Irigator",
                    "Area",
                    "RPM",
                    "Bar",
                    "Debit (m3/J)",
                    "Kec. PE (m/J)",
                    "Vol (m3)",
                    "Tebal (mm)",
                    "Solar/J",
                  ],
                  rows: rows.map((r) => [
                    formatDateID(r.tanggalKalibrasi),
                    r.engine.kodeUnit,
                    r.irrigator?.kodeUnit || "-",
                    r.wilayah.kode,
                    String(r.putaranEngineRpm ?? "-"),
                    String(r.tekananHoseBar ?? "-"),
                    String(r.debitAirM3Jam ?? "-"),
                    String(r.kecepatanPeMJam ?? "-"),
                    String(r.volumeSiramM3 ?? "-"),
                    String(r.tebalSiramMm ?? "-"),
                    String(r.solarPerJam ?? "-"),
                  ]),
                  fileName: "laporan-kalibrasi-irigasi-pg1",
                  orientation: "portrait",
                  docNo: "F/FS/OFS/C.0",
                  rev: "0",
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3EBE3] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-[#1B7A3D]" />
              Ekspor PDF
            </button>
            <button
              type="button"
              onClick={() => {
                if (!ensureAuthenticated()) return;
                setForm((prev) => ({
                  ...prev,
                  wilayahId:
                    !isAdmin && userWilayahId
                      ? String(userWilayahId)
                      : wilayahList[0]?.id
                      ? String(wilayahList[0].id)
                      : "",
                }));
                setModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1B7A3D] hover:bg-[#145E2E] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Input Kalibrasi Irigasi
            </button>
          </>
        }
      />

      <div className="shrink-0 bg-white rounded-xl border border-[#E3EBE3] p-2.5 sm:p-3 mb-3 flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari engine, sumur, petugas..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-8 sm:pl-9 pr-2.5 py-1.5 sm:py-2 text-xs"
          />
        </div>
        <select
          value={isAreaUser ? String(userWilayahId) : filterWilayah}
          disabled={isAreaUser}
          onChange={(e) => setFilterWilayah(e.target.value)}
          className="shrink-0 rounded-lg border border-[#E3EBE3] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs bg-white disabled:bg-[#F6FAF6] disabled:text-[#26352A] disabled:font-semibold"
        >
          {!isAreaUser && <option value="">Semua Area</option>}
          {wilayahList
            .filter((w) => !isAreaUser || w.id === userWilayahId)
            .map((w) => (
              <option key={w.id} value={w.id}>
                {w.kode}
              </option>
            ))}
        </select>
      </div>

      <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-2.5 font-semibold w-11 text-center whitespace-nowrap border border-[#2B7A46]">No</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tgl Kalibrasi</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Engine</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Irigator</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Area</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">RPM</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Bar</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Debit (m&sup3;/J)</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Kec. PE (m/J)</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Vol Siram (m&sup3;)</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Tebal (mm)</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Solar/Jam</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Petugas</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Cetak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={14} className="py-8 text-center text-[#737D75]">
                    Memuat data kalibrasi...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-8 text-center text-[#737D75]">
                    Belum ada data kalibrasi engine lapangan.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-2.5 px-3 text-center text-[#737D75]">{idx + 1}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{formatDateID(r.tanggalKalibrasi)}</td>
                    <td className="py-2.5 px-3 font-bold text-[#145E2E]">{r.engine.kodeUnit}</td>
                    <td className="py-2.5 px-3">{r.irrigator?.kodeUnit || "-"}</td>
                    <td className="py-2.5 px-3">{r.wilayah.kode}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#737D75]">
                      {r.putaranEngineRpm ?? "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#737D75]">
                      {r.tekananHoseBar ?? "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#1B7A3D]">
                      {r.debitAirM3Jam ?? "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{r.kecepatanPeMJam ?? "-"}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{r.volumeSiramM3 ?? "-"}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{r.tebalSiramMm ?? "-"}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{r.solarPerJam ?? "-"}</td>
                    <td className="py-2.5 px-3 text-[#737D75]">{r.username || "-"}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => printLaporanKalibrasi(r)}
                        title="Cetak Laporan Kalibrasi Irigasi (F/FS/OFS/C.0)"
                        className="inline-flex items-center gap-1 rounded-md border border-[#E3EBE3] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#E8F5E9] cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 mb-4 border-b border-[#E3EBE3] pb-3">
              <div>
                <p className="text-[11px] font-semibold text-[#145E2E]">
                  PT. Great Giant Foods &bull; Doc. No. F/FS/OFS/C.0 (Rev. 0)
                </p>
                <h2 className="text-base font-bold text-[#26352A]">
                  Form Laporan Kalibrasi Irigasi (Hitung Otomatis)
                </h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* Baris Utama: Tanggal, Area, Engine, Irigator */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal Kalibrasi *</label>
                  <input
                    type="date"
                    required
                    value={form.tanggalKalibrasi}
                    onChange={(e) => setForm({ ...form, tanggalKalibrasi: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Area *</label>
                  <select
                    required
                    disabled={isAreaUser}
                    value={form.wilayahId}
                    onChange={(e) => setForm({ ...form, wilayahId: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white disabled:bg-[#F6FAF6]"
                  >
                    {wilayahList
                      .filter((w) => !isAreaUser || w.id === userWilayahId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.kode}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kode Engine *</label>
                  <select
                    required
                    value={form.engineId}
                    onChange={(e) => handleEngineSelect(e.target.value)}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    <option value="">-- Pilih Engine --</option>
                    {allowedEngines.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.kodeUnit} ({e.tipe})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kode Irigator</label>
                  <select
                    value={form.irrigatorId}
                    onChange={(e) => handleIrrigatorSelect(e.target.value)}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    <option value="">-- Opsional --</option>
                    {allowedIrrigators.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.kodeUnit} ({i.tipe})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 3 Blok Data Form (PIPA, ENGINE, IRIGATOR) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {/* PIPA */}
                <div className="rounded-xl border border-[#E3EBE3] p-3 space-y-2.5 bg-[#FAFDFB]">
                  <p className="font-bold text-[#145E2E] border-b border-[#E3EBE3] pb-1">PIPA &amp; SUMBER</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">Jml Pipa (pcs)</label>
                      <input type="number" min={0} value={form.jumlahPipa} onChange={(e) => setForm({ ...form, jumlahPipa: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Pipa PE (m)</label>
                      <input type="number" min={0} step="0.1" value={form.pipaPeMeter} onChange={(e) => setForm({ ...form, pipaPeMeter: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Jarak Eng-Irr (m)</label>
                      <input type="number" min={0} value={form.jarakEngIrigator} onChange={(e) => setForm({ ...form, jarakEngIrigator: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Jarak Irr-Gun (m)</label>
                      <input type="number" min={0} value={form.jarakIrigatorGun} onChange={(e) => setForm({ ...form, jarakIrigatorGun: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Lokasi Sumur</label>
                      <input value={form.lokasiSumberAir} onChange={(e) => setForm({ ...form, lokasiSumberAir: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Kedalaman Sumur (m)</label>
                      <input type="number" min={0} step="0.1" value={form.kedalamanSumur} onChange={(e) => setForm({ ...form, kedalamanSumur: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                  </div>
                </div>

                {/* ENGINE */}
                <div className="rounded-xl border border-[#E3EBE3] p-3 space-y-2.5 bg-[#FAFDFB]">
                  <p className="font-bold text-[#145E2E] border-b border-[#E3EBE3] pb-1">ENGINE</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">Jenis (Web DB)</label>
                      <input readOnly value={selectedEngine?.tipe || "-"} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-[#F2F6F3] text-[#26352A]" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Usia (Web DB)</label>
                      <input readOnly value={computeUsia(selectedEngine?.tahunPerolehan)} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-[#F2F6F3] text-[#26352A]" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Putaran (RPM)</label>
                      <input type="number" min={0} value={form.putaranEngineRpm} onChange={(e) => setForm({ ...form, putaranEngineRpm: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Solar /Jam (L)</label>
                      <input type="number" min={0} step="0.1" value={form.solarPerJam} onChange={(e) => setForm({ ...form, solarPerJam: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div className="col-span-2">
                      <label className="block font-semibold mb-1">Speck Pompa</label>
                      <input value={form.speckPompa} onChange={(e) => setForm({ ...form, speckPompa: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" placeholder="Contoh: Caprari / Rover" />
                    </div>
                  </div>
                </div>

                {/* IRIGATOR */}
                <div className="rounded-xl border border-[#E3EBE3] p-3 space-y-2.5 bg-[#FAFDFB]">
                  <p className="font-bold text-[#145E2E] border-b border-[#E3EBE3] pb-1">IRIGATOR</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold mb-1">Pressure (Bar)</label>
                      <input type="number" min={0} step="0.1" value={form.tekananHoseBar} onChange={(e) => setForm({ ...form, tekananHoseBar: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Pressure Nozzle</label>
                      <input type="number" min={0} step="0.1" value={form.pressureNozzle} onChange={(e) => setForm({ ...form, pressureNozzle: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Jenis Nozzle</label>
                      <select value={form.ukuranNozzleInch} onChange={(e) => setForm({ ...form, ukuranNozzleInch: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white">
                        <option value='22"'>22&quot;</option>
                        <option value='25"'>25&quot;</option>
                        <option value='27"'>27&quot;</option>
                        <option value='30"'>30&quot;</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Lebar Siram (m)</label>
                      <input readOnly value={lebarTotal > 0 ? `${lebarTotal} m` : "-"} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-[#F2F6F3] font-semibold" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Kiri (m)</label>
                      <input type="number" min={0} step="0.1" value={form.lebarKiri} onChange={(e) => setForm({ ...form, lebarKiri: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Kanan (m)</label>
                      <input type="number" min={0} step="0.1" value={form.lebarKanan} onChange={(e) => setForm({ ...form, lebarKanan: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Pengukuran Debit Air & Kecepatan (3 Ulangan) */}
              <div className="rounded-xl bg-[#F6FAF6] border border-[#E3EBE3] p-3.5 space-y-2.5">
                <p className="font-bold text-[#26352A]">
                  Pengukuran Debit Air (FlowMeter) &amp; Kecepatan PE (Jarak 1 Meter)
                </p>
                <div className="grid grid-cols-6 gap-2 text-[11px] font-semibold text-[#66736B]">
                  <span>Ulangan</span>
                  <span>Awal (M3)</span>
                  <span>Akhir (M3)</span>
                  <span>Total (M3)</span>
                  <span>Waktu S1 (Dtk)</span>
                  <span>Kecepatan S2 (Dtk/1m)</span>
                </div>
                {[1, 2, 3].map((n) => {
                  const tVal = n === 1 ? v1 : n === 2 ? v2 : v3;
                  return (
                    <div key={n} className="grid grid-cols-6 gap-2 items-center">
                      <span className="font-semibold text-[#26352A]">Ulangan {n}</span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Awal"
                        value={form[`awal${n}` as keyof typeof form]}
                        onChange={(e) => setForm({ ...form, [`awal${n}`]: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white text-right"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Akhir"
                        value={form[`akhir${n}` as keyof typeof form]}
                        onChange={(e) => setForm({ ...form, [`akhir${n}`]: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white text-right"
                      />
                      <input
                        readOnly
                        value={tVal !== null ? tVal.toFixed(2) : "-"}
                        className="rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-[#E8F5E9] text-right font-semibold text-[#145E2E]"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Dtk (S1)"
                        value={form[`waktu${n}` as keyof typeof form]}
                        onChange={(e) => setForm({ ...form, [`waktu${n}`]: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white text-right"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Dtk/1m (S2)"
                        value={form[`waktuTempuh${n}` as keyof typeof form]}
                        onChange={(e) => setForm({ ...form, [`waktuTempuh${n}`]: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white text-right"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Preview Hitung Otomatis (4 Rumus F/FS/OFS/C.0) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 rounded-xl bg-[#E8F5E9] border border-[#1F8543]/25 p-3.5">
                <div>
                  <p className="text-[11px] text-[#145E2E]">1. Debit Air (Db)</p>
                  <p className="text-sm font-bold text-[#1B7A3D]">{debit ? debit.toFixed(2) : "-"} m&sup3;/Jam</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#145E2E]">Kecepatan PE (V)</p>
                  <p className="text-sm font-bold text-[#1B7A3D]">{kecPe ? kecPe.toFixed(2) : "-"} m/Jam</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#145E2E]">2. Lama Siram (J=139/V)</p>
                  <p className="text-sm font-bold text-[#1B7A3D]">{lamaSiram ? lamaSiram.toFixed(2) : "-"} Jam</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#145E2E]">3. Volume Siram (Vs)</p>
                  <p className="text-sm font-bold text-[#1B7A3D]">{volumeSiram ? volumeSiram.toFixed(2) : "-"} m&sup3;</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#145E2E]">4. Tebal Siram (Vs/10)</p>
                  <p className="text-sm font-bold text-[#1B7A3D]">{tebal ? tebal.toFixed(2) : "-"} mm</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3EBE3]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#E3EBE3] px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Laporan Kalibrasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
