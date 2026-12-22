"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Plus, Search, Download, FileText, Pencil, Trash2, X } from "lucide-react";
import { InventarisasiTabs } from "@/components/inventarisasi/InventarisasiTabs";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface IrrigatorRow {
  id: number;
  kodeUnit: string;
  tipe: string;
  tahunPerolehan: number | null;
  wilayahId: number;
  wilayah: Wilayah;
  lokasiOperasional: string | null;
  kondisi: string;
  panjangPe: string | null;
  grade: string | null;
}

export default function IrrigatorPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";
  const userWilayahId = session?.user?.wilayahId ?? null;
  const isAreaUser = session?.user?.role === "USER" && Boolean(userWilayahId);
  const canEditRow = (rowWilayahId: number) =>
    !session?.user || isAdmin || userWilayahId === rowWilayahId;

  const [rows, setRows] = useState<IrrigatorRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [filterTipe, setFilterTipe] = useState("");
  const [filterKondisi, setFilterKondisi] = useState("");
  const [filterGrade, setFilterGrade] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tipe: "ITI",
    kodeUnit: "",
    tahunPerolehan: "",
    wilayahId: "",
    lokasiOperasional: "",
    kondisi: "Ready",
    panjangPe: "",
    grade: "Good",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "25",
        ...(search ? { search } : {}),
        ...(isAreaUser && userWilayahId
          ? { wilayahId: String(userWilayahId) }
          : filterWilayah
          ? { wilayahId: filterWilayah }
          : {}),
        ...(filterTipe ? { tipe: filterTipe } : {}),
        ...(filterKondisi ? { kondisi: filterKondisi } : {}),
        ...(filterGrade ? { grade: filterGrade } : {}),
      });
      const res = await fetch(`/api/inventarisasi/irrigator?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
      setTotalPages(json.pagination?.totalPages ?? 1);
      setTotal(json.pagination?.total ?? 0);
    } catch {
      showToast("Gagal memuat data irrigator.", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterWilayah, filterTipe, filterKondisi, filterGrade, isAreaUser, userWilayahId, showToast]);

  useEffect(() => {
    fetch("/api/wilayah").then((r) => r.json()).then((j) => setWilayahList(j.data ?? []));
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
      showToast("Fitur tambah irrigator hanya tersedia untuk Admin.", "error");
      return;
    }
    setEditingId(null);
    setForm({
      tipe: "ITI",
      kodeUnit: "",
      tahunPerolehan: "",
      wilayahId: !isAdmin && userWilayahId ? String(userWilayahId) : (wilayahList[0]?.id ? String(wilayahList[0].id) : ""),
      lokasiOperasional: "",
      kondisi: "Ready",
      panjangPe: "",
      grade: "Good",
    });
    setModalOpen(true);
  };

  const openEdit = (row: IrrigatorRow) => {
    if (!ensureAuthenticated()) return;
    setEditingId(row.id);
    setForm({
      tipe: row.tipe,
      kodeUnit: row.kodeUnit,
      tahunPerolehan: row.tahunPerolehan ? String(row.tahunPerolehan) : "",
      wilayahId: String(row.wilayahId),
      lokasiOperasional: row.lokasiOperasional || "",
      kondisi: row.kondisi,
      panjangPe: row.panjangPe || "",
      grade: row.grade || "Good",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/inventarisasi/irrigator/${editingId}` : "/api/inventarisasi/irrigator";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          tahunPerolehan: form.tahunPerolehan ? Number(form.tahunPerolehan) : null,
          wilayahId: Number(form.wilayahId),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(editingId ? "Data irrigator diperbarui." : "Irrigator ditambahkan.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: IrrigatorRow) => {
    if (!confirm(`Hapus irrigator ${row.kodeUnit}?`)) return;
    const res = await fetch(`/api/inventarisasi/irrigator/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Irrigator dihapus.");
      loadData();
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Inventarisasi Irrigator PG 1</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Data unit BTI & ITI sesuai Master Data Irigasi ({total} unit).
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                rows.map((r) => ({
                  "Tipe Irigator": r.tipe,
                  "Kode Irigator": r.kodeUnit,
                  "Tahun Perolehan": r.tahunPerolehan || "",
                  Area: r.lokasiOperasional || r.wilayah.kode,
                  "Kondisi Irigator": r.kondisi,
                  "Panjang PE": r.panjangPe || "-",
                  Grade: r.grade || "-",
                })),
                "IrigatorIrigasi",
                "inventarisasi-irrigator-pg1"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1B7A3D]" />
            Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPDF({
                title: "Inventarisasi Irrigator – Estate PG 1",
                subtitle: `Total Data: ${total} unit`,
                headers: ["Tipe Irigator", "Kode Irigator", "Tahun Perolehan", "Area", "Kondisi Irigator", "Panjang PE", "Grade"],
                rows: rows.map((r) => [
                  r.tipe,
                  r.kodeUnit,
                  r.tahunPerolehan || "-",
                  r.lokasiOperasional || r.wilayah.kode,
                  r.kondisi,
                  r.panjangPe || "-",
                  r.grade || "-",
                ]),
                fileName: "laporan-irrigator-pg1",
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#1B7A3D]" />
            PDF
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tambah Irrigator
            </button>
          )}
        </div>
      </div>

      <InventarisasiTabs />

      <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari kode / area..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select value={filterTipe} onChange={(e) => { setFilterTipe(e.target.value); setPage(1); }} className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white">
          <option value="">Semua Tipe</option>
          <option value="BTI">BTI</option>
          <option value="ITI">ITI</option>
        </select>
        <select
          value={isAreaUser ? String(userWilayahId) : filterWilayah}
          disabled={isAreaUser}
          onChange={(e) => { setFilterWilayah(e.target.value); setPage(1); }}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white disabled:bg-[#F6FAF6] disabled:text-[#26352A] disabled:font-semibold"
        >
          {!isAreaUser && <option value="">Semua Area</option>}
          {wilayahList
            .filter((w) => !isAreaUser || w.id === userWilayahId)
            .map((w) => <option key={w.id} value={w.id}>{w.kode}</option>)}
        </select>
        <select value={filterKondisi} onChange={(e) => { setFilterKondisi(e.target.value); setPage(1); }} className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white">
          <option value="">Semua Kondisi</option>
          <option value="Ready">Ready</option>
          <option value="Perbaikan">Perbaikan</option>
          <option value="FADA">FADA</option>
        </select>
        <select value={filterGrade} onChange={(e) => { setFilterGrade(e.target.value); setPage(1); }} className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white">
          <option value="">Semua Grade</option>
          <option value="Good">Good</option>
          <option value="Average">Average</option>
          <option value="Poor">Poor</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white">
              <tr>
                <th className="py-3 px-4 font-semibold w-12 text-center border border-[#2B7A46]">No</th>
                <th className="py-3 px-4 font-semibold border border-[#2B7A46]">Tipe Irigator</th>
                <th className="py-3 px-4 font-semibold border border-[#2B7A46]">Kode Irigator</th>
                <th className="py-3 px-4 font-semibold text-right border border-[#2B7A46]">Tahun Perolehan</th>
                <th className="py-3 px-4 font-semibold border border-[#2B7A46]">Area</th>
                <th className="py-3 px-4 font-semibold border border-[#2B7A46]">Kondisi Irigator</th>
                <th className="py-3 px-4 font-semibold text-right border border-[#2B7A46]">Panjang PE</th>
                <th className="py-3 px-4 font-semibold border border-[#2B7A46]">Grade</th>
                <th className="py-3 px-4 font-semibold text-right border border-[#2B7A46]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr><td colSpan={9} className="py-8 text-center text-[#737D75]">Memuat data irrigator...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={9} className="py-8 text-center text-[#737D75]">Tidak ada data ditemukan.</td></tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-2.5 px-4 text-center text-[#737D75] font-medium">{(page - 1) * 25 + idx + 1}</td>
                    <td className="py-2.5 px-4 font-semibold">{r.tipe}</td>
                    <td className="py-2.5 px-4 font-bold text-[#145E2E]">{r.kodeUnit}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-[#737D75]">{r.tahunPerolehan || "-"}</td>
                    <td className="py-2.5 px-4">{r.lokasiOperasional || r.wilayah?.kode}</td>
                    <td className="py-2.5 px-4">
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
                    <td className="py-2.5 px-4 text-right tabular-nums font-medium">{r.panjangPe || "-"}</td>
                    <td className="py-2.5 px-4">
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
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {canEditRow(r.wilayahId) && (
                        <button type="button" onClick={() => openEdit(r)} className="p-1 text-[#737D75] hover:text-[#1B7A3D] cursor-pointer" title="Edit"><Pencil className="h-4 w-4" /></button>
                      )}
                      {isAdmin && <button type="button" onClick={() => handleDelete(r)} className="p-1 text-red-500 hover:text-red-700 cursor-pointer"><Trash2 className="h-4 w-4" /></button>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-[#E3EBE3] text-xs text-[#737D75]">
          <span>Total {total} unit | Halaman {page} dari {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-md border border-[#E3EBE3] px-3 py-1 disabled:opacity-40 cursor-pointer">Sebelumnya</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-md border border-[#E3EBE3] px-3 py-1 disabled:opacity-40 cursor-pointer">Berikutnya</button>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">{editingId ? "Edit Irrigator" : "Tambah Irrigator"}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="h-5 w-5 text-[#737D75]" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tipe Irigator *</label>
                  <select value={form.tipe} onChange={(e) => setForm({ ...form, tipe: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="BTI">BTI</option>
                    <option value="ITI">ITI</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kode Irigator *</label>
                  <input required value={form.kodeUnit} onChange={(e) => setForm({ ...form, kodeUnit: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tahun Perolehan</label>
                  <input type="number" value={form.tahunPerolehan} onChange={(e) => setForm({ ...form, tahunPerolehan: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" placeholder="Opsional" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Area *</label>
                  <select required disabled={!isAdmin && Boolean(userWilayahId)} value={form.wilayahId} onChange={(e) => setForm({ ...form, wilayahId: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white disabled:bg-[#F6FAF6]">
                    {wilayahList.map((w) => <option key={w.id} value={w.id}>{w.kode}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Keterangan Area Lapangan</label>
                  <input value={form.lokasiOperasional} onChange={(e) => setForm({ ...form, lokasiOperasional: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" placeholder="Contoh: Lakop ( Div 2 )" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kondisi Irigator</label>
                  <select value={form.kondisi} onChange={(e) => setForm({ ...form, kondisi: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="Ready">Ready</option>
                    <option value="Perbaikan">Perbaikan</option>
                    <option value="FADA">FADA</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Panjang PE (m)</label>
                  <input value={form.panjangPe} onChange={(e) => setForm({ ...form, panjangPe: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" placeholder="Contoh: 360 atau -" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Grade</label>
                  <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="Good">Good</option>
                    <option value="Average">Average</option>
                    <option value="Poor">Poor</option>
                  </select>
                </div>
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
