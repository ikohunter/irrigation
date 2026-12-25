"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Plus, Search, Download, FileText, Pencil, Trash2, X } from "lucide-react";
import { InventarisasiStickyHeader } from "@/components/inventarisasi/InventarisasiTabs";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface EngineRow {
  id: number;
  kodeUnit: string;
  tipe: string;
  tahunPerolehan: number | null;
  sumberAir: string | null;
  wilayahId: number;
  wilayah: Wilayah;
  kondisi: string;
  kalibrasi: string | null;
  kapasitasTangki: string | number | null;
  grade: string | null;
  rpm: string | null;
  hm: string | null;
  thermalIndicator: string | null;
  ampereCharge: string | null;
  catatan: string | null;
}

export default function EnginePage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";
  const userWilayahId = session?.user?.wilayahId ?? null;
  const isAreaUser = session?.user?.role === "USER" && Boolean(userWilayahId);
  const canEditRow = (rowWilayahId: number) =>
    !session?.user || isAdmin || userWilayahId === rowWilayahId;

  const [rows, setRows] = useState<EngineRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [filterSumber, setFilterSumber] = useState("");
  const [filterKondisi, setFilterKondisi] = useState("");
  const [filterGrade, setFilterGrade] = useState("");
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    kodeUnit: "",
    tipe: "SPC",
    tahunPerolehan: "",
    sumberAir: "Reservoir",
    wilayahId: "",
    kondisi: "Ready",
    kalibrasi: "Belum",
    kapasitasTangki: "",
    grade: "Good",
    rpm: "Normal",
    hm: "Normal",
    thermalIndicator: "Normal",
    ampereCharge: "Normal",
    catatan: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: "1",
        limit: "1000",
        ...(search ? { search } : {}),
        ...(isAreaUser && userWilayahId
          ? { wilayahId: String(userWilayahId) }
          : filterWilayah
          ? { wilayahId: filterWilayah }
          : {}),
        ...(filterSumber ? { sumberAir: filterSumber } : {}),
        ...(filterKondisi ? { kondisi: filterKondisi } : {}),
        ...(filterGrade ? { grade: filterGrade } : {}),
      });
      const res = await fetch(`/api/inventarisasi/engine?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
      setTotal(json.pagination?.total ?? 0);
    } catch {
      showToast("Gagal memuat data engine.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, filterWilayah, filterSumber, filterKondisi, filterGrade, isAreaUser, userWilayahId, showToast]);

  useEffect(() => {
    fetch("/api/wilayah")
      .then((r) => r.json())
      .then((j) => setWilayahList(j.data ?? []));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreate = () => {
    if (!ensureAuthenticated()) return;
    if (!isAdmin) {
      showToast("Fitur tambah engine hanya tersedia untuk Admin.", "error");
      return;
    }
    setEditingId(null);
    setForm({
      kodeUnit: "",
      tipe: "SPC",
      tahunPerolehan: "",
      sumberAir: "Reservoir",
      wilayahId: !isAdmin && userWilayahId ? String(userWilayahId) : (wilayahList[0]?.id ? String(wilayahList[0].id) : ""),
      kondisi: "Ready",
      kalibrasi: "Belum",
      kapasitasTangki: "",
      grade: "Good",
      rpm: "Normal",
      hm: "Normal",
      thermalIndicator: "Normal",
      ampereCharge: "Normal",
      catatan: "",
    });
    setModalOpen(true);
  };

  const openEdit = (row: EngineRow) => {
    if (!ensureAuthenticated()) return;
    setEditingId(row.id);
    setForm({
      kodeUnit: row.kodeUnit,
      tipe: row.tipe,
      tahunPerolehan: row.tahunPerolehan ? String(row.tahunPerolehan) : "",
      sumberAir: row.sumberAir || "Reservoir",
      wilayahId: String(row.wilayahId),
      kondisi: row.kondisi,
      kalibrasi: row.kalibrasi || "Belum",
      kapasitasTangki: row.kapasitasTangki ? String(row.kapasitasTangki) : "",
      grade: row.grade || "Good",
      rpm: row.rpm || "Normal",
      hm: row.hm || "Normal",
      thermalIndicator: row.thermalIndicator || "Normal",
      ampereCharge: row.ampereCharge || "Normal",
      catatan: row.catatan || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        tahunPerolehan: form.tahunPerolehan ? Number(form.tahunPerolehan) : null,
        kapasitasTangki: form.kapasitasTangki ? Number(form.kapasitasTangki) : null,
        wilayahId: Number(form.wilayahId),
      };
      const url = editingId
        ? `/api/inventarisasi/engine/${editingId}`
        : "/api/inventarisasi/engine";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(editingId ? "Data engine diperbarui." : "Engine baru ditambahkan.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: EngineRow) => {
    if (!confirm(`Hapus engine ${row.kodeUnit}?`)) return;
    const res = await fetch(`/api/inventarisasi/engine/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Data engine dihapus.");
      loadData();
    } else {
      showToast("Gagal menghapus engine.", "error");
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-82px)] sm:h-[calc(100dvh-90px)] overflow-hidden">
      <InventarisasiStickyHeader
        title="Inventarisasi Engine Irigasi"
        subtitle={`Data unit engine PG 1 sesuai struktur Master Data Irigasi (${total} unit).`}
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  rows.map((r) => ({
                    Tipe: r.tipe,
                    "Kode Engine": r.kodeUnit,
                    "Tahun Perolehan": r.tahunPerolehan || "-",
                    "Sumber Air": r.sumberAir || "-",
                    Area: r.wilayah.kode,
                    Kondisi: r.kondisi,
                    Kalibrasi: r.kalibrasi || "Belum",
                    "Kapasitas Tangki": r.kapasitasTangki || "-",
                    Grade: r.grade || "-",
                    RPM: r.rpm || "-",
                    HM: r.hm || "-",
                    Thermal: r.thermalIndicator || "-",
                    "Ampere/Charge": r.ampereCharge || "-",
                    Keterangan: r.catatan || "",
                  })),
                  "EngineIrigasi",
                  "inventarisasi-engine-pg1"
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3EBE3] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#1B7A3D]" />
              Excel
            </button>
            <button
              type="button"
              onClick={() =>
                exportToPDF({
                  title: "Inventarisasi Engine Irigasi – Estate PG 1",
                  subtitle: `Total Data: ${total} unit`,
                  headers: ["Tipe", "Kode Engine", "Tahun", "Sumber Air", "Area", "Kondisi", "Grade", "Keterangan"],
                  rows: rows.map((r) => [
                    r.tipe,
                    r.kodeUnit,
                    r.tahunPerolehan || "-",
                    r.sumberAir || "-",
                    r.wilayah.kode,
                    r.kondisi,
                    r.grade || "-",
                    r.catatan || "-",
                  ]),
                  fileName: "laporan-engine-pg1",
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3EBE3] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-[#1B7A3D]" />
              PDF
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1B7A3D] hover:bg-[#145E2E] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Engine
              </button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="shrink-0 bg-white rounded-xl border border-[#E3EBE3] p-2.5 sm:p-3 mb-3 grid grid-cols-2 lg:grid-cols-5 gap-2">
        <div className="relative col-span-2 lg:col-span-1">
          <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
            placeholder="Cari kode / tipe..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-8 sm:pl-9 pr-2.5 py-1.5 sm:py-2 text-xs"
          />
        </div>
        <select
          value={isAreaUser ? String(userWilayahId) : filterWilayah}
          disabled={isAreaUser}
          onChange={(e) => setFilterWilayah(e.target.value)}
          className="w-full rounded-lg border border-[#E3EBE3] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs bg-white disabled:bg-[#F6FAF6] disabled:text-[#26352A] disabled:font-semibold"
        >
          {!isAreaUser && <option value="">Semua Area</option>}
          {wilayahList
            .filter((w) => !isAreaUser || w.id === userWilayahId)
            .map((w) => (
              <option key={w.id} value={w.id}>{w.kode}</option>
            ))}
        </select>
        <select
          value={filterSumber}
          onChange={(e) => setFilterSumber(e.target.value)}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Sumber Air</option>
          <option value="Deep Well">Deep Well</option>
          <option value="Reservoir">Reservoir</option>
        </select>
        <select
          value={filterKondisi}
          onChange={(e) => setFilterKondisi(e.target.value)}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Kondisi</option>
          <option value="Ready">Ready</option>
          <option value="Perbaikan">Perbaikan</option>
          <option value="Dipinjam">Dipinjam</option>
          <option value="FADA">FADA</option>
        </select>
        <select
          value={filterGrade}
          onChange={(e) => setFilterGrade(e.target.value)}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Grade</option>
          <option value="Good">Good</option>
          <option value="Average">Average</option>
          <option value="Poor">Poor</option>
        </select>
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-2.5 font-semibold w-10 text-center whitespace-nowrap border border-[#2B7A46]">No</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tipe</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Kode Engine</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tahun</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Sumber Air</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Area</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Kondisi</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Grade</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Kalibrasi</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tangki (L)</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Indikator (RPM/HM/T/A)</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Keterangan</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={13} className="py-8 text-center text-[#737D75]">Memuat data engine...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-8 text-center text-[#737D75]">Tidak ada data engine ditemukan.</td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-2 px-2.5 text-center text-[#737D75] font-medium">{idx + 1}</td>
                    <td className="py-2 px-2.5 font-semibold whitespace-nowrap">{r.tipe}</td>
                    <td className="py-2 px-2.5 font-bold text-[#145E2E] whitespace-nowrap">{r.kodeUnit}</td>
                    <td className="py-2 px-2.5 text-right tabular-nums text-[#737D75] whitespace-nowrap">{r.tahunPerolehan || "-"}</td>
                    <td className="py-2 px-2.5 whitespace-nowrap">{r.sumberAir || "-"}</td>
                    <td className="py-2 px-2.5 font-medium whitespace-nowrap">{r.wilayah?.kode}</td>
                    <td className="py-2 px-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.kondisi === "Ready"
                            ? "bg-[#E8F5E9] text-[#145E2E]"
                            : r.kondisi === "FADA"
                            ? "bg-red-100 text-red-700"
                            : "bg-[#FFE477] text-[#5C4500]"
                        }`}
                      >
                        {r.kondisi}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          r.grade === "Good"
                            ? "bg-[#0070C0] text-white"
                            : r.grade === "Average"
                            ? "bg-[#00B050] text-white"
                            : r.grade === "Poor"
                            ? "bg-[#FFFF00] text-black border border-yellow-400"
                            : "bg-[#FF0000] text-white"
                        }`}
                      >
                        {r.grade || "-"}
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-[#737D75] whitespace-nowrap">{r.kalibrasi || "Belum"}</td>
                    <td className="py-2 px-2.5 text-right tabular-nums text-[#737D75] whitespace-nowrap">
                      {r.kapasitasTangki ? Number(r.kapasitasTangki).toLocaleString("id-ID") : "-"}
                    </td>
                    <td className="py-2 px-2.5 text-[11px] whitespace-nowrap">
                      {[r.rpm, r.hm, r.thermalIndicator, r.ampereCharge].map((ind, idx) => (
                        <span
                          key={idx}
                          className={`mr-1 font-semibold ${
                            ind === "Rusak" ? "text-red-600" : ind === "Tidak Ada" ? "text-[#737D75]" : "text-[#145E2E]"
                          }`}
                        >
                          {ind === "Rusak" ? "X" : ind === "Tidak Ada" ? "-" : "OK"}
                        </span>
                      ))}
                    </td>
                    <td className="py-2 px-2.5 text-[#737D75] max-w-[120px] truncate">{r.catatan || "-"}</td>
                    <td className="py-2 px-2.5 text-center whitespace-nowrap">
                      {canEditRow(r.wilayahId) && (
                        <button type="button" onClick={() => openEdit(r)} className="p-1 text-[#737D75] hover:text-[#1B7A3D] cursor-pointer" title="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {isAdmin && (
                        <button type="button" onClick={() => handleDelete(r)} className="p-1 text-red-500 hover:text-red-700 cursor-pointer">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                {editingId ? "Edit Unit Engine" : "Tambah Unit Engine"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="h-5 w-5 text-[#737D75]" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tipe Engine *</label>
                  <select value={form.tipe} onChange={(e) => setForm({ ...form, tipe: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    {["DEC", "DED", "DEM", "IBN", "SPC", "SPE", "SPM"].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kode Engine *</label>
                  <input required value={form.kodeUnit} onChange={(e) => setForm({ ...form, kodeUnit: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Area *</label>
                  <select required disabled={!isAdmin && Boolean(userWilayahId)} value={form.wilayahId} onChange={(e) => setForm({ ...form, wilayahId: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white disabled:bg-[#F6FAF6]">
                    {wilayahList.map((w) => <option key={w.id} value={w.id}>{w.kode}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Sumber Air</label>
                  <select value={form.sumberAir} onChange={(e) => setForm({ ...form, sumberAir: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="Deep Well">Deep Well</option>
                    <option value="Reservoir">Reservoir</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kondisi Engine</label>
                  <select value={form.kondisi} onChange={(e) => setForm({ ...form, kondisi: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="Ready">Ready</option>
                    <option value="Perbaikan">Perbaikan</option>
                    <option value="Dipinjam">Dipinjam</option>
                    <option value="FADA">FADA</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Grade</label>
                  <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="Good">Good</option>
                    <option value="Average">Average</option>
                    <option value="Poor">Poor</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tahun Perolehan</label>
                  <input type="number" value={form.tahunPerolehan} onChange={(e) => setForm({ ...form, tahunPerolehan: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kapasitas Tangki</label>
                  <input type="number" step="0.001" value={form.kapasitasTangki} onChange={(e) => setForm({ ...form, kapasitasTangki: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Keterangan</label>
                <input value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3EBE3]">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#E3EBE3] px-4 py-2 font-semibold cursor-pointer">Batal</button>
                <button type="submit" disabled={saving} className="rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer">{saving ? "Menyimpan..." : "Simpan"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
