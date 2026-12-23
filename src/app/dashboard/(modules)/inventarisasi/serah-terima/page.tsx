"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, FileText, Printer, X } from "lucide-react";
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
    jenisAset: "Engine",
    wilayahAsalId: "",
    wilayahTujuanId: "",
    pihakMenyerahkan: "",
    pihakMenerima: "",
    referensiId: "",
    kodeUnit: "",
    namaAset: "",
    kondisiSaatSerah: "Baik",
    jumlah: "1",
    keterangan: "",
  });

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

  useEffect(() => {
    Promise.all([
      fetch("/api/wilayah").then((r) => r.json()),
      fetch("/api/inventarisasi/engine?limit=200").then((r) => r.json()),
      fetch("/api/inventarisasi/irrigator?limit=200").then((r) => r.json()),
      fetch("/api/inventarisasi/pipa?limit=100").then((r) => r.json()),
    ]).then(([w, e, i, p]) => {
      setWilayahList(w.data ?? []);
      setEngines(
        (e.data ?? []).map((x: { id: number; kodeUnit: string; tipe: string; wilayahId: number; kondisi: string; wilayah?: { kode: string } }) => ({
          id: x.id,
          kodeUnit: x.kodeUnit,
          label: `${x.kodeUnit} (${x.tipe} - ${x.wilayah?.kode || ""})`,
          wilayahId: x.wilayahId,
          kondisi: x.kondisi,
        }))
      );
      setIrrigators(
        (i.data ?? []).map((x: { id: number; kodeUnit: string; tipe: string; wilayahId: number; kondisi: string; wilayah?: { kode: string } }) => ({
          id: x.id,
          kodeUnit: x.kodeUnit,
          label: `${x.kodeUnit} (${x.tipe} - ${x.wilayah?.kode || ""})`,
          wilayahId: x.wilayahId,
          kondisi: x.kondisi,
        }))
      );
      setPipas(
        (p.data ?? []).map((x: { id: number; kodePipa: string; jenisPipa: string; stok: number; satuan: string; wilayahId: number; kondisi: string; wilayah?: { kode: string } }) => ({
          id: x.id,
          kodeUnit: x.kodePipa,
          label: `${x.kodePipa} - ${x.jenisPipa} (${x.wilayah?.kode || ""}) [Stok: ${x.stok} ${x.satuan}]`,
          wilayahId: x.wilayahId,
          kondisi: x.kondisi || "Good",
          stok: x.stok,
          satuan: x.satuan,
        }))
      );
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleUnitSelect = (idStr: string) => {
    const list =
      form.jenisAset === "Engine"
        ? engines
        : form.jenisAset === "Irrigator"
        ? irrigators
        : pipas;
    const found = list.find((u) => String(u.id) === idStr);
    if (found) {
      setForm((prev) => ({
        ...prev,
        referensiId: idStr,
        kodeUnit: found.kodeUnit,
        namaAset: found.label,
        wilayahAsalId: String(found.wilayahId),
        kondisiSaatSerah: found.kondisi,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const kategoriUnit =
        form.jenisAset === "Engine"
          ? "Engine"
          : form.jenisAset === "Irrigator"
          ? "Irrigator"
          : form.jenisAset === "Pipa"
          ? "Pipa"
          : "Aset";

      const payload = {
        tanggal: form.tanggal,
        jenisAset: form.jenisAset,
        wilayahAsalId: Number(form.wilayahAsalId),
        wilayahTujuanId: Number(form.wilayahTujuanId),
        pihakMenyerahkan: form.pihakMenyerahkan,
        pihakMenerima: form.pihakMenerima,
        keterangan: form.keterangan,
        details: [
          {
            kategoriUnit,
            referensiId: form.referensiId ? Number(form.referensiId) : null,
            kodeUnit: form.kodeUnit || "ASET-01",
            namaAset: form.namaAset || form.jenisAset,
            kondisiSaatSerah: form.kondisiSaatSerah,
            jumlah: Math.max(1, Number(form.jumlah) || 1),
          },
        ],
      };
      const res = await fetch("/api/inventarisasi/serah-terima", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(`Dokumen ${json.data.nomorDokumen} berhasil dibuat.`);
      setModalOpen(false);
      loadData();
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
      headers: ["Kategori", "Kode Unit", "Nama Aset", "Kondisi", "Jumlah"],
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

  const isSelectUnit =
    form.jenisAset === "Engine" ||
    form.jenisAset === "Irrigator" ||
    form.jenisAset === "Pipa";

  const unitOptions =
    form.jenisAset === "Engine"
      ? engines
      : form.jenisAset === "Irrigator"
      ? irrigators
      : pipas;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Serah Terima Antar FS</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Berita acara serah terima Engine, Irrigator, Pipa, dan aset antar FS (Kijung, Lakop, dan Divisi 2) Estate PG 1.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() =>
              exportToPDF({
                title: "Rekapitulasi Serah Terima Antar FS (Kijung, Lakop, Divisi 2)",
                headers: ["No. Dokumen", "Tanggal", "Jenis", "FS Asal", "FS Tujuan", "Penyerah", "Penerima"],
                rows: rows.map((r) => [
                  r.nomorDokumen,
                  formatDateID(r.tanggal),
                  r.jenisAset,
                  r.wilayahAsal.kode,
                  r.wilayahTujuan.kode,
                  r.pihakMenyerahkan,
                  r.pihakMenerima,
                ]),
                fileName: "rekap-serah-terima-pg1",
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#1B7A3D]" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={() => {
              if (!ensureAuthenticated()) return;
              setForm((prev) => ({
                ...prev,
                wilayahAsalId: wilayahList[0]?.id ? String(wilayahList[0].id) : "",
                wilayahTujuanId: wilayahList[1]?.id ? String(wilayahList[1].id) : "",
              }));
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Buat Serah Terima Antar FS
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 mb-5">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor dokumen, pihak penyerah/penerima..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#1B7A3D]"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E3EBE3] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#E8F5E9] border-b border-[#E3EBE3] text-[#26352A]">
              <tr>
                <th className="py-3 px-4 font-semibold w-12 text-center">No</th>
                <th className="py-3 px-4 font-semibold">No. Dokumen</th>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">Jenis & Unit / Item</th>
                <th className="py-3 px-4 font-semibold">Perpindahan FS</th>
                <th className="py-3 px-4 font-semibold">Pihak Terkait</th>
                <th className="py-3 px-4 font-semibold text-right">Cetak</th>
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
                    <td className="py-3 px-4 font-bold text-[#145E2E]">{r.nomorDokumen}</td>
                    <td className="py-3 px-4">{formatDateID(r.tanggal)}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{r.jenisAset}</p>
                      <p className="text-[11px] text-[#737D75]">
                        {r.details.map((d) => `${d.kodeUnit} (${d.jumlah})`).join(", ")}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      {r.wilayahAsal.kode} &rarr; <strong>{r.wilayahTujuan.kode}</strong>
                    </td>
                    <td className="py-3 px-4">
                      <p>Dari: {r.pihakMenyerahkan}</p>
                      <p className="text-[11px] text-[#737D75]">Ke: {r.pihakMenerima}</p>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => printDocument(r)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E3EBE3] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#E8F5E9] cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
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
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                Form Serah Terima Antar FS
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  <label className="block font-semibold mb-1">Jenis Aset *</label>
                  <select
                    value={form.jenisAset}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        jenisAset: e.target.value,
                        referensiId: "",
                        kodeUnit: "",
                        namaAset: "",
                        jumlah: "1",
                      })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    <option value="Engine">Engine</option>
                    <option value="Irrigator">Irrigator</option>
                    <option value="Pipa">Pipa</option>
                    <option value="Aset Lainnya">Aset Lainnya</option>
                  </select>
                </div>
              </div>

              {isSelectUnit ? (
                <div className={`grid gap-3 ${form.jenisAset === "Pipa" ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1"}`}>
                  <div className={form.jenisAset === "Pipa" ? "sm:col-span-2" : ""}>
                    <label className="block font-semibold mb-1">Pilih {form.jenisAset} *</label>
                    <select
                      required
                      value={form.referensiId}
                      onChange={(e) => handleUnitSelect(e.target.value)}
                      className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                    >
                      <option value="">-- Pilih {form.jenisAset} --</option>
                      {unitOptions.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {form.jenisAset === "Pipa" && (
                    <div>
                      <label className="block font-semibold mb-1">Jumlah Pipa *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={form.jumlah}
                        onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                        className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Kode Aset *</label>
                    <input
                      required
                      value={form.kodeUnit}
                      onChange={(e) => setForm({ ...form, kodeUnit: e.target.value })}
                      className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Nama Aset *</label>
                    <input
                      required
                      value={form.namaAset}
                      onChange={(e) => setForm({ ...form, namaAset: e.target.value })}
                      className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">FS Asal *</label>
                  <select
                    required
                    value={form.wilayahAsalId}
                    onChange={(e) => setForm({ ...form, wilayahAsalId: e.target.value })}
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
                    {wilayahList.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.kode} - {w.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Pihak Menyerahkan *</label>
                  <input
                    required
                    value={form.pihakMenyerahkan}
                    onChange={(e) => setForm({ ...form, pihakMenyerahkan: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Pihak Menerima *</label>
                  <input
                    required
                    value={form.pihakMenerima}
                    onChange={(e) => setForm({ ...form, pihakMenerima: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Kondisi Saat Serah Terima</label>
                <select
                  value={form.kondisiSaatSerah}
                  onChange={(e) => setForm({ ...form, kondisiSaatSerah: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                >
                  <option value="Good">Good / Baik</option>
                  <option value="Average">Average</option>
                  <option value="Poor">Poor</option>
                  <option value="Ready">Ready</option>
                  <option value="Perbaikan">Perbaikan</option>
                </select>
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
                  {saving ? "Memproses..." : "Simpan Serah Terima"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
