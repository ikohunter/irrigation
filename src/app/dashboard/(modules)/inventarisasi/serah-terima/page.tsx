"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, FileText, Printer, Trash2, X } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToPDF } from "@/lib/export-utils";
import { formatDateID } from "@/lib/utils";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface UnitOption {
  id: number;
  kodeUnit: string;
  label: string;
  wilayahId: number;
  kondisi: string;
  stok?: number;
  satuan?: string;
}

interface DraftTransferItem {
  kategoriUnit: "Engine" | "Irrigator" | "Pipa" | "Aset";
  referensiId: string;
  kodeUnit: string;
  namaAset: string;
  kondisiSaatSerah: string;
  jumlah: string;
}

interface SerahTerimaRow {
  id: number;
  nomorDokumen: string;
  tanggal: string;
  jenisAset: string;
  wilayahAsal: Wilayah;
  wilayahTujuan: Wilayah;
  pihakMenyerahkan: string;
  pihakMenerima: string;
  status: string;
  keterangan: string | null;
  details: Array<{
    id: number;
    kategoriUnit: string;
    kodeUnit: string;
    namaAset: string;
    kondisiSaatSerah: string;
    jumlah: number;
  }>;
}

const createEmptyItem = (): DraftTransferItem => ({
  kategoriUnit: "Engine",
  referensiId: "",
  kodeUnit: "",
  namaAset: "",
  kondisiSaatSerah: "Good",
  jumlah: "1",
});

export default function SerahTerimaPage() {
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const [rows, setRows] = useState<SerahTerimaRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [engines, setEngines] = useState<UnitOption[]>([]);
  const [irrigators, setIrrigators] = useState<UnitOption[]>([]);
  const [pipas, setPipas] = useState<UnitOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    wilayahAsalId: "",
    wilayahTujuanId: "",
    pihakMenyerahkan: "",
    pihakMenerima: "",
    keterangan: "",
  });

  const [items, setItems] = useState<DraftTransferItem[]>([createEmptyItem()]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ ...(search ? { search } : {}) });
      const res = await fetch(`/api/inventarisasi/serah-terima?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
    } catch {
      showToast("Gagal memuat riwayat serah terima.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  const loadMasterUnits = useCallback(async () => {
    try {
      const [w, e, i, p] = await Promise.all([
        fetch("/api/wilayah").then((r) => r.json()),
        fetch("/api/inventarisasi/engine?limit=500").then((r) => r.json()),
        fetch("/api/inventarisasi/irrigator?limit=500").then((r) => r.json()),
        fetch("/api/inventarisasi/pipa?limit=200").then((r) => r.json()),
      ]);
      setWilayahList(w.data ?? []);
      setEngines(
        (e.data ?? []).map(
          (x: {
            id: number;
            kodeUnit: string;
            tipe: string;
            wilayahId: number;
            kondisi: string;
            wilayah?: { kode: string };
          }) => ({
            id: x.id,
            kodeUnit: x.kodeUnit,
            label: `${x.kodeUnit} (${x.tipe} - ${x.wilayah?.kode || ""})`,
            wilayahId: x.wilayahId,
            kondisi: x.kondisi || "Ready",
          })
        )
      );
      setIrrigators(
        (i.data ?? []).map(
          (x: {
            id: number;
            kodeUnit: string;
            tipe: string;
            wilayahId: number;
            kondisi: string;
            wilayah?: { kode: string };
          }) => ({
            id: x.id,
            kodeUnit: x.kodeUnit,
            label: `${x.kodeUnit} (${x.tipe} - ${x.wilayah?.kode || ""})`,
            wilayahId: x.wilayahId,
            kondisi: x.kondisi || "Ready",
          })
        )
      );
      setPipas(
        (p.data ?? []).map(
          (x: {
            id: number;
            kodePipa: string;
            jenisPipa: string;
            stok: number;
            good: number;
            average: number;
            poor: number;
            reject: number;
            satuan: string;
            wilayahId: number;
            kondisi: string;
            wilayah?: { kode: string };
          }) => {
            const totalStok = x.good + x.average + x.poor + x.reject || x.stok;
            return {
              id: x.id,
              kodeUnit: x.kodePipa,
              label: `${x.kodePipa} - ${x.jenisPipa} (${x.wilayah?.kode || ""}) [Stok: ${totalStok} ${x.satuan}]`,
              wilayahId: x.wilayahId,
              kondisi: "Good",
              stok: totalStok,
              satuan: x.satuan,
            };
          }
        )
      );
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMasterUnits();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadMasterUnits]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = () => {
    if (!ensureAuthenticated()) return;
    const wAsal = wilayahList[0]?.id ? String(wilayahList[0].id) : "";
    const wTujuan = wilayahList[1]?.id ? String(wilayahList[1].id) : "";
    setForm({
      tanggal: new Date().toISOString().slice(0, 10),
      wilayahAsalId: wAsal,
      wilayahTujuanId: wTujuan,
      pihakMenyerahkan: "",
      pihakMenerima: "",
      keterangan: "",
    });
    setItems([createEmptyItem()]);
    setModalOpen(true);
  };

  const updateItem = (idx: number, patch: Partial<DraftTransferItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const getUnitOptionsForRow = (kategori: DraftTransferItem["kategoriUnit"]) => {
    const raw =
      kategori === "Engine"
        ? engines
        : kategori === "Irrigator"
        ? irrigators
        : kategori === "Pipa"
        ? pipas
        : [];
    if (!form.wilayahAsalId) return raw;
    return raw.filter((u) => String(u.wilayahId) === form.wilayahAsalId);
  };

  const handleSelectUnitForRow = (idx: number, idStr: string) => {
    const row = items[idx];
    const options = getUnitOptionsForRow(row.kategoriUnit);
    const found = options.find((u) => String(u.id) === idStr);
    if (found) {
      updateItem(idx, {
        referensiId: idStr,
        kodeUnit: found.kodeUnit,
        namaAset: found.label,
        kondisiSaatSerah: found.kondisi || "Good",
      });
    } else {
      updateItem(idx, { referensiId: idStr, kodeUnit: "", namaAset: "" });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.wilayahAsalId === form.wilayahTujuanId) {
      showToast("FS Asal dan FS Tujuan harus berbeda.", "error");
      return;
    }
    setSaving(true);
    try {
      const uniqueCategories = Array.from(new Set(items.map((it) => it.kategoriUnit)));
      const jenisAsetLabel =
        uniqueCategories.length === 1
          ? uniqueCategories[0]
          : `Campuran (${uniqueCategories.join(", ")})`;

      const payload = {
        tanggal: form.tanggal,
        jenisAset: jenisAsetLabel.slice(0, 40),
        wilayahAsalId: Number(form.wilayahAsalId),
        wilayahTujuanId: Number(form.wilayahTujuanId),
        pihakMenyerahkan: form.pihakMenyerahkan,
        pihakMenerima: form.pihakMenerima,
        keterangan: form.keterangan || null,
        details: items.map((it) => ({
          kategoriUnit: it.kategoriUnit,
          referensiId: it.referensiId ? Number(it.referensiId) : null,
          kodeUnit: it.kodeUnit || "ASET-01",
          namaAset: it.namaAset || it.kategoriUnit,
          kondisiSaatSerah: it.kondisiSaatSerah || "Good",
          jumlah: Math.max(1, Number(it.jumlah) || 1),
        })),
      };

      const res = await fetch("/api/inventarisasi/serah-terima", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(
        `Dokumen ${json.data.nomorDokumen} tersimpan & Data Utama berhasil diperbarui.`
      );
      setModalOpen(false);
      await Promise.all([loadData(), loadMasterUnits()]);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const printDocument = (doc: SerahTerimaRow) => {
    exportToPDF({
      title: `Berita Acara Serah Terima Antar FS (${doc.nomorDokumen})`,
      subtitle: `Tanggal: ${formatDateID(doc.tanggal)} | Dari FS: ${doc.wilayahAsal.nama} -> Ke FS: ${doc.wilayahTujuan.nama} | Penyerah: ${doc.pihakMenyerahkan} | Penerima: ${doc.pihakMenerima}`,
      headers: ["Kategori", "Kode Unit / Pipa", "Nama Aset", "Kondisi", "Jumlah"],
      rows: doc.details.map((d) => [
        d.kategoriUnit,
        d.kodeUnit,
        d.namaAset,
        d.kondisiSaatSerah,
        d.jumlah,
      ]),
      fileName: `BAST-${doc.nomorDokumen}`,
      orientation: "portrait",
    });
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-82px)] sm:h-[calc(100dvh-90px)] overflow-hidden">
      <div className="shrink-0 -mx-2.5 sm:-mx-4 lg:-mx-5 px-2.5 sm:px-4 lg:px-5 pb-2.5 mb-2.5 bg-[#F6FAF6] border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-[#26352A] truncate">Serah Terima Antar FS</h1>
          <p className="hidden md:block text-xs sm:text-sm text-[#737D75] truncate">
            Portal terpadu perpindahan multi-aset (Engine, Irrigator, Pipa, dan perlengkapan) antar FS (Kijung, Lakop, Divisi 2) yang terintegrasi otomatis ke Data Utama.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              exportToPDF({
                title: "Rekapitulasi Serah Terima Antar FS (Kijung, Lakop, Divisi 2)",
                headers: ["No. Dokumen", "Tanggal", "Jenis & Item", "FS Asal", "FS Tujuan", "Penyerah", "Penerima"],
                rows: rows.map((r) => [
                  r.nomorDokumen,
                  formatDateID(r.tanggal),
                  r.details.map((d) => `${d.kategoriUnit}: ${d.kodeUnit} (${d.jumlah})`).join("; "),
                  r.wilayahAsal.kode,
                  r.wilayahTujuan.kode,
                  r.pihakMenyerahkan,
                  r.pihakMenerima,
                ]),
                fileName: "rekap-serah-terima-pg1",
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3EBE3] bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#1B7A3D]" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1B7A3D] hover:bg-[#145E2E] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            Buat Serah Terima Antar FS
          </button>
        </div>
      </div>

      <div className="shrink-0 bg-white rounded-xl border border-[#E3EBE3] p-2.5 sm:p-3 mb-3">
        <div className="relative max-w-md">
          <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor dokumen, pihak penyerah/penerima, jenis aset..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-8 sm:pl-9 pr-3 py-1.5 sm:py-2 text-xs focus:outline-none focus:border-[#1B7A3D]"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3 font-semibold w-12 text-center whitespace-nowrap border border-[#2B7A46]">No</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">No. Dokumen</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tanggal</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Jenis &amp; Unit / Item</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Perpindahan FS</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Pihak Terkait</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Cetak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#737D75]">
                    Memuat riwayat serah terima...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#737D75]">
                    Belum ada transaksi serah terima.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-3 px-4 text-center text-[#737D75] font-medium">{idx + 1}</td>
                    <td className="py-3 px-4 font-bold text-[#145E2E] whitespace-nowrap">{r.nomorDokumen}</td>
                    <td className="py-3 px-4 whitespace-nowrap">{formatDateID(r.tanggal)}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#26352A] mb-0.5">{r.jenisAset}</p>
                      <div className="space-y-0.5 text-[11px] text-[#737D75]">
                        {r.details.map((d) => (
                          <div key={d.id}>
                            <span className="font-semibold text-[#145E2E]">{d.kategoriUnit}:</span>{" "}
                            {d.kodeUnit} ({d.jumlah}) &bull; {d.kondisiSaatSerah}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {r.wilayahAsal.kode} &rarr; <strong>{r.wilayahTujuan.kode}</strong>
                    </td>
                    <td className="py-3 px-4">
                      <p>Dari: <strong>{r.pihakMenyerahkan}</strong></p>
                      <p className="text-[11px] text-[#737D75]">Ke: {r.pihakMenerima}</p>
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => printDocument(r)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E3EBE3] px-2.5 py-1.5 text-[11px] font-semibold hover:bg-[#E8F5E9] cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5 text-[#1B7A3D]" />
                        Cetak PDF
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
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E3EBE3]">
              <div>
                <h2 className="text-base font-bold text-[#26352A]">
                  Form Serah Terima Multi-Aset Antar FS
                </h2>
                <p className="text-[11px] text-[#737D75]">
                  Bisa memindahkan banyak item sekaligus (Engine, Irrigator, Pipa, dan Aset lainnya) dalam 1 berita acara.
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">FS Asal *</label>
                  <select
                    required
                    value={form.wilayahAsalId}
                    onChange={(e) => {
                      const nextAsal = e.target.value;
                      setForm({ ...form, wilayahAsalId: nextAsal });
                      setItems((prev) =>
                        prev.map((it) => ({
                          ...it,
                          referensiId: "",
                          kodeUnit: it.kategoriUnit === "Aset" ? it.kodeUnit : "",
                          namaAset: it.kategoriUnit === "Aset" ? it.namaAset : "",
                        }))
                      );
                    }}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    {wilayahList.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.kode} - {w.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">FS Tujuan *</label>
                  <select
                    required
                    value={form.wilayahTujuanId}
                    onChange={(e) => setForm({ ...form, wilayahTujuanId: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    {wilayahList
                      .filter((w) => String(w.id) !== form.wilayahAsalId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.kode} - {w.nama}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Pihak Menyerahkan *</label>
                  <input
                    required
                    value={form.pihakMenyerahkan}
                    onChange={(e) => setForm({ ...form, pihakMenyerahkan: e.target.value })}
                    placeholder="Nama petugas FS asal"
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Pihak Menerima *</label>
                  <input
                    required
                    value={form.pihakMenerima}
                    onChange={(e) => setForm({ ...form, pihakMenerima: e.target.value })}
                    placeholder="Nama petugas FS tujuan"
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
              </div>

              {/* Daftar Multi-Aset */}
              <div className="rounded-xl border border-[#C8D7CC] bg-[#FAFDFB] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#145E2E]">
                    Daftar Aset yang Dipindahkan ({items.length} item)
                  </span>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => [...prev, createEmptyItem()])}
                    className="inline-flex items-center gap-1 rounded-md bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Item Aset
                  </button>
                </div>

                <div className="space-y-2.5">
                  {items.map((it, idx) => {
                    const isSelectUnit = it.kategoriUnit !== "Aset";
                    const options = getUnitOptionsForRow(it.kategoriUnit);
                    return (
                      <div
                        key={idx}
                        className="bg-white rounded-lg border border-[#E3EBE3] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#26352A]">
                            Item #{idx + 1}
                          </span>
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:text-red-800 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Hapus
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold mb-1">
                              Jenis Aset *
                            </label>
                            <select
                              value={it.kategoriUnit}
                              onChange={(e) =>
                                updateItem(idx, {
                                  kategoriUnit: e.target.value as DraftTransferItem["kategoriUnit"],
                                  referensiId: "",
                                  kodeUnit: "",
                                  namaAset: "",
                                  jumlah: "1",
                                  kondisiSaatSerah:
                                    e.target.value === "Pipa" ? "Good" : "Ready",
                                })
                              }
                              className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white"
                            >
                              <option value="Engine">Engine</option>
                              <option value="Irrigator">Irrigator</option>
                              <option value="Pipa">Pipa</option>
                              <option value="Aset">Aset Lainnya</option>
                            </select>
                          </div>

                          {isSelectUnit ? (
                            <div className="sm:col-span-5">
                              <label className="block text-[11px] font-semibold mb-1">
                                Pilih {it.kategoriUnit} (FS Asal) *
                              </label>
                              <select
                                required
                                value={it.referensiId}
                                onChange={(e) => handleSelectUnitForRow(idx, e.target.value)}
                                className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 bg-white"
                              >
                                <option value="">-- Pilih {it.kategoriUnit} --</option>
                                {options.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <>
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-semibold mb-1">
                                  Kode *
                                </label>
                                <input
                                  required
                                  value={it.kodeUnit}
                                  onChange={(e) =>
                                    updateItem(idx, { kodeUnit: e.target.value })
                                  }
                                  placeholder="ASET-01"
                                  className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-semibold mb-1">
                                  Nama Aset *
                                </label>
                                <input
                                  required
                                  value={it.namaAset}
                                  onChange={(e) =>
                                    updateItem(idx, { namaAset: e.target.value })
                                  }
                                  placeholder="Selang hisap, dll"
                                  className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5"
                                />
                              </div>
                            </>
                          )}

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-semibold mb-1">
                              Jumlah *
                            </label>
                            <input
                              type="number"
                              min={1}
                              required
                              disabled={
                                it.kategoriUnit === "Engine" ||
                                it.kategoriUnit === "Irrigator"
                              }
                              value={it.jumlah}
                              onChange={(e) =>
                                updateItem(idx, { jumlah: e.target.value })
                              }
                              className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 text-right disabled:bg-[#F6FAF6]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-semibold mb-1">
                              Kondisi
                            </label>
                            <select
                              value={it.kondisiSaatSerah}
                              onChange={(e) =>
                                updateItem(idx, { kondisiSaatSerah: e.target.value })
                              }
                              className="w-full rounded-lg border border-[#E3EBE3] px-2 py-1.5 bg-white"
                            >
                              <option value="Good">Good</option>
                              <option value="Average">Average</option>
                              <option value="Poor">Poor</option>
                              <option value="Reject">Reject</option>
                              <option value="Ready">Ready</option>
                              <option value="Perbaikan">Perbaikan</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Keterangan (Opsional)</label>
                <input
                  value={form.keterangan}
                  onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                  placeholder="Catatan tambahan perpindahan aset..."
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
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
                  {saving ? "Memproses..." : "Simpan & Update Data Utama"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
