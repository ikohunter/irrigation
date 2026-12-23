"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Plus, Search, Download, FileText, Pencil, Trash2, X } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";
import { formatDateID } from "@/lib/utils";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface UnitOption {
  id: number;
  kodeUnit: string;
  tipe: string;
  wilayahId: number;
}

interface PerbaikanRow {
  id: number;
  tanggal: string;
  username: string | null;
  kategoriUnit: "Engine" | "Irrigator";
  engineId: number | null;
  irrigatorId: number | null;
  wilayahId: number | null;
  wilayah: Wilayah | null;
  engine: { id: number; kodeUnit: string; tipe: string } | null;
  irrigator: { id: number; kodeUnit: string; tipe: string } | null;
  jenisPerawatan: string;
  sparepart: string | null;
  tanggalPengerjaan: string | null;
  downtime: string | null;
  status: string;
}

export default function DataPerbaikanPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";
  const userWilayahId = session?.user?.wilayahId ?? null;
  const isAreaUser = session?.user?.role === "USER" && Boolean(userWilayahId);
  const canEditRow = (rowWilayahId: number | null) =>
    !session?.user || isAdmin || (rowWilayahId !== null && userWilayahId === rowWilayahId);

  const [rows, setRows] = useState<PerbaikanRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [engines, setEngines] = useState<UnitOption[]>([]);
  const [irrigators, setIrrigators] = useState<UnitOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    kategoriUnit: "Engine" as "Engine" | "Irrigator",
    unitId: "",
    wilayahId: "",
    jenisPerawatan: "",
    sparepart: "",
    tanggalPengerjaan: "",
    downtime: "Tidak" as "Ya" | "Tidak",
    status: "Proses Perbaikan" as "Proses Perbaikan" | "Selesai",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "20",
        ...(search ? { search } : {}),
        ...(isAreaUser && userWilayahId
          ? { wilayahId: String(userWilayahId) }
          : filterWilayah
          ? { wilayahId: filterWilayah }
          : {}),
        ...(filterStatus ? { status: filterStatus } : {}),
      });
      const res = await fetch(`/api/inventarisasi/perbaikan?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
      setTotalPages(json.pagination?.totalPages ?? 1);
      setTotal(json.pagination?.total ?? 0);
    } catch {
      showToast("Gagal memuat data perbaikan.", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterWilayah, filterStatus, isAreaUser, userWilayahId, showToast]);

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

  const openCreate = () => {
    if (!ensureAuthenticated()) return;
    setEditingId(null);
    setForm({
      tanggal: new Date().toISOString().slice(0, 10),
      kategoriUnit: "Engine",
      unitId: "",
      wilayahId:
        !isAdmin && userWilayahId
          ? String(userWilayahId)
          : wilayahList[0]?.id
          ? String(wilayahList[0].id)
          : "",
      jenisPerawatan: "",
      sparepart: "",
      tanggalPengerjaan: "",
      downtime: "Tidak",
      status: "Proses Perbaikan",
    });
    setModalOpen(true);
  };

  const openEdit = (r: PerbaikanRow) => {
    if (!ensureAuthenticated()) return;
    setEditingId(r.id);
    setForm({
      tanggal: r.tanggal.slice(0, 10),
      kategoriUnit: r.kategoriUnit,
      unitId: String(r.engineId || r.irrigatorId || ""),
      wilayahId: String(r.wilayahId || ""),
      jenisPerawatan: r.jenisPerawatan,
      sparepart: r.sparepart || "",
      tanggalPengerjaan: r.tanggalPengerjaan ? r.tanggalPengerjaan.slice(0, 10) : "",
      downtime: (r.downtime === "Ya" ? "Ya" : "Tidak") as "Ya" | "Tidak",
      status: (r.status === "Selesai" ? "Selesai" : "Proses Perbaikan") as
        | "Proses Perbaikan"
        | "Selesai",
    });
    setModalOpen(true);
  };

  const handleSelectUnit = (unitIdStr: string) => {
    const list = form.kategoriUnit === "Engine" ? engines : irrigators;
    const found = list.find((u) => String(u.id) === unitIdStr);
    setForm((prev) => ({
      ...prev,
      unitId: unitIdStr,
      ...(found && (isAdmin || !userWilayahId)
        ? { wilayahId: String(found.wilayahId) }
        : {}),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = editingId
        ? {
            jenisPerawatan: form.jenisPerawatan,
            sparepart: form.sparepart || null,
            tanggalPengerjaan: form.tanggalPengerjaan || null,
            downtime: form.downtime,
            status: form.status,
          }
        : {
            tanggal: form.tanggal,
            kategoriUnit: form.kategoriUnit,
            engineId: form.kategoriUnit === "Engine" && form.unitId ? Number(form.unitId) : null,
            irrigatorId:
              form.kategoriUnit === "Irrigator" && form.unitId ? Number(form.unitId) : null,
            wilayahId: Number(form.wilayahId),
            jenisPerawatan: form.jenisPerawatan,
            sparepart: form.sparepart || null,
            tanggalPengerjaan: form.tanggalPengerjaan || null,
            downtime: form.downtime,
            status: form.status,
          };

      const url = editingId
        ? `/api/inventarisasi/perbaikan/${editingId}`
        : "/api/inventarisasi/perbaikan";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      showToast(
        editingId
          ? "Data perbaikan diperbarui & status unit disinkronkan."
          : "Data perbaikan disimpan & status unit disinkronkan."
      );
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: PerbaikanRow) => {
    if (!confirm("Hapus catatan perbaikan ini?")) return;
    const res = await fetch(`/api/inventarisasi/perbaikan/${r.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Data perbaikan dihapus.");
      loadData();
    }
  };

  const filteredUnits = (form.kategoriUnit === "Engine" ? engines : irrigators).filter(
    (u) => isAdmin || !userWilayahId || u.wilayahId === userWilayahId
  );

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Data Perbaikan Unit Irigasi</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Catatan kerusakan, aktivitas perbaikan, sparepart digunakan, downtime, dan sinkronisasi status Ready/Perbaikan.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                rows.map((r) => ({
                  "Tanggal Rusak": formatDateID(r.tanggal),
                  Username: r.username || "-",
                  Unit: r.kategoriUnit,
                  "Kode Engine": r.engine?.kodeUnit || "-",
                  "Kode Irigator": r.irrigator?.kodeUnit || "-",
                  Area: r.wilayah?.kode || "-",
                  Aktivitas: r.jenisPerawatan,
                  "Sparepart Digunakan": r.sparepart || "-",
                  "Tanggal Pengerjaan": formatDateID(r.tanggalPengerjaan),
                  "Downtime?": r.downtime || "Tidak",
                  Status: r.status,
                })),
                "DataPerbaikan",
                "data-perbaikan-pg1"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[#1B7A3D]" />
            Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPDF({
                title: "Laporan Data Perbaikan Unit – Estate PG 1",
                subtitle: `Total Catatan: ${total}`,
                headers: ["Tgl Rusak", "Unit", "Kode", "Area", "Aktivitas", "Sparepart", "Downtime", "Status"],
                rows: rows.map((r) => [
                  formatDateID(r.tanggal),
                  r.kategoriUnit,
                  r.engine?.kodeUnit || r.irrigator?.kodeUnit || "-",
                  r.wilayah?.kode || "-",
                  r.jenisPerawatan,
                  r.sparepart || "-",
                  r.downtime || "Tidak",
                  r.status,
                ]),
                fileName: "laporan-perbaikan-pg1",
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#1B7A3D]" />
            PDF
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Catat Perbaikan
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari kode unit, aktivitas, sparepart..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs"
          />
        </div>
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
        <select value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }} className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white">
          <option value="">Semua Status</option>
          <option value="Proses Perbaikan">Proses Perbaikan</option>
          <option value="Selesai">Selesai</option>
        </select>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-3 mb-4">
        {loading ? (
          <div className="bg-white rounded-xl border border-[#E3EBE3] p-6 text-center text-xs text-[#737D75]">
            Memuat data perbaikan...
          </div>
        ) : rows.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E3EBE3] p-6 text-center text-xs text-[#737D75]">
            Belum ada catatan perbaikan unit.
          </div>
        ) : (
          rows.map((r, idx) => (
            <div
              key={r.id}
              className="bg-white rounded-xl border-[1.5px] border-[#8FA896] p-3.5 shadow-2xs space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#E3EBE3] pb-2">
                <div>
                  <span className="text-[11px] font-semibold text-[#737D75]">
                    #{(page - 1) * 20 + idx + 1} &bull; {formatDateID(r.tanggal)}
                  </span>
                  <p className="font-bold text-[#145E2E] text-sm mt-0.5">
                    {r.kategoriUnit} {r.engine?.kodeUnit || r.irrigator?.kodeUnit || "-"}
                  </p>
                  <p className="text-[11px] text-[#737D75]">
                    Area: <strong className="text-[#26352A]">{r.wilayah?.kode || "-"}</strong> &bull; User: {r.username || "-"}
                  </p>
                </div>
                <span
                  className={`shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    r.status === "Selesai"
                      ? "bg-[#E8F5E9] text-[#145E2E]"
                      : "bg-[#FFE477] text-[#5C4500]"
                  }`}
                >
                  {r.status}
                </span>
              </div>

              <div className="space-y-1">
                <p className="font-semibold text-[#26352A]">{r.jenisPerawatan}</p>
                <p className="text-[11px] text-[#737D75]">
                  Sparepart: <span className="text-[#26352A]">{r.sparepart || "-"}</span>
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#737D75] pt-0.5">
                  <span>Tgl Kerja: <strong className="text-[#26352A]">{formatDateID(r.tanggalPengerjaan)}</strong></span>
                  <span>Downtime: <strong className={r.downtime === "Ya" ? "text-red-600" : "text-[#26352A]"}>{r.downtime || "Tidak"}</strong></span>
                </div>
              </div>

              {(canEditRow(r.wilayahId) || isAdmin) && (
                <div className="flex justify-end gap-2 pt-2 border-t border-[#E3EBE3]">
                  {canEditRow(r.wilayahId) && (
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E3EBE3] px-2.5 py-1 text-[11px] font-semibold text-[#1B7A3D] hover:bg-[#E8F5E9] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Table (md and up) */}
      <div className="bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden shadow-2xs">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white">
              <tr>
                <th className="py-3 px-3 font-bold w-11 text-center whitespace-nowrap border-r border-white/15">No</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Tanggal Rusak</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Username</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Unit</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Kode Engine</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Kode Irigator</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Area</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Aktivitas</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Sparepart Digunakan</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Tgl Pengerjaan</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Downtime?</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap border-r border-white/15">Status</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C8D7CC]">
              {loading ? (
                <tr><td colSpan={13} className="py-8 text-center text-[#737D75]">Memuat data perbaikan...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={13} className="py-8 text-center text-[#737D75]">Belum ada catatan perbaikan unit.</td></tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#737D75] font-medium border-r border-[#E3EBE3]">{(page - 1) * 20 + idx + 1}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap border-r border-[#E3EBE3]">{formatDateID(r.tanggal)}</td>
                    <td className="py-2.5 px-3 text-[#737D75] whitespace-nowrap border-r border-[#E3EBE3]">{r.username || "-"}</td>
                    <td className="py-2.5 px-3 font-semibold whitespace-nowrap border-r border-[#E3EBE3]">{r.kategoriUnit}</td>
                    <td className="py-2.5 px-3 font-bold text-[#145E2E] whitespace-nowrap border-r border-[#E3EBE3]">{r.engine?.kodeUnit || "-"}</td>
                    <td className="py-2.5 px-3 font-bold text-[#145E2E] whitespace-nowrap border-r border-[#E3EBE3]">{r.irrigator?.kodeUnit || "-"}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap border-r border-[#E3EBE3]">{r.wilayah?.kode || "-"}</td>
                    <td className="py-2.5 px-3 min-w-[180px] border-r border-[#E3EBE3]">{r.jenisPerawatan}</td>
                    <td className="py-2.5 px-3 min-w-[180px] text-[#737D75] border-r border-[#E3EBE3]">{r.sparepart || "-"}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap border-r border-[#E3EBE3]">{formatDateID(r.tanggalPengerjaan)}</td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap border-r border-[#E3EBE3]">{r.downtime || "Tidak"}</td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap border-r border-[#E3EBE3]">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.status === "Selesai"
                            ? "bg-[#E8F5E9] text-[#145E2E]"
                            : "bg-[#FFE477] text-[#5C4500]"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      {canEditRow(r.wilayahId) && (
                        <button type="button" onClick={() => openEdit(r)} className="p-1 text-[#737D75] hover:text-[#1B7A3D] cursor-pointer" title="Edit"><Pencil className="h-4 w-4" /></button>
                      )}
                      {isAdmin && <button type="button" onClick={() => handleDelete(r)} className="p-1 text-red-500 hover:text-red-700 cursor-pointer" title="Hapus"><Trash2 className="h-4 w-4" /></button>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-[#E3EBE3] bg-[#FAFDFB] text-xs text-[#737D75]">
          <span>Total {total} catatan | Halaman {page} dari {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-md border border-[#E3EBE3] bg-white px-3 py-1 disabled:opacity-40 cursor-pointer">Sebelumnya</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-md border border-[#E3EBE3] bg-white px-3 py-1 disabled:opacity-40 cursor-pointer">Berikutnya</button>
          </div>
        </div>
      </div>

      {/* Modal Form */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                {editingId ? "Update Status & Data Perbaikan" : "Catat Kerusakan / Perbaikan Unit"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="h-5 w-5 text-[#737D75]" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              {!editingId && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Tanggal Rusak *</label>
                      <input type="date" required value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Unit *</label>
                      <select
                        value={form.kategoriUnit}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            kategoriUnit: e.target.value as "Engine" | "Irrigator",
                            unitId: "",
                          })
                        }
                        className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                      >
                        <option value="Engine">Engine</option>
                        <option value="Irrigator">Irrigator</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Kode {form.kategoriUnit} *</label>
                      <select required value={form.unitId} onChange={(e) => handleSelectUnit(e.target.value)} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                        <option value="">-- Pilih {form.kategoriUnit} --</option>
                        {filteredUnits.map((u) => (
                          <option key={u.id} value={u.id}>{u.kodeUnit} ({u.tipe})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Area *</label>
                      <select required disabled={!isAdmin && Boolean(userWilayahId)} value={form.wilayahId} onChange={(e) => setForm({ ...form, wilayahId: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white disabled:bg-[#F6FAF6]">
                        {wilayahList.map((w) => <option key={w.id} value={w.id}>{w.kode}</option>)}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block font-semibold mb-1">Aktivitas Perbaikan *</label>
                <input required value={form.jenisPerawatan} onChange={(e) => setForm({ ...form, jenisPerawatan: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" placeholder="Contoh: Ganti perpak diesel / Overhaul" />
              </div>

              <div>
                <label className="block font-semibold mb-1">Sparepart Digunakan</label>
                <input value={form.sparepart} onChange={(e) => setForm({ ...form, sparepart: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" placeholder="Contoh: Seal kit, V-Belt, Filter Solar" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tgl Pengerjaan</label>
                  <input type="date" value={form.tanggalPengerjaan} onChange={(e) => setForm({ ...form, tanggalPengerjaan: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Downtime?</label>
                  <select value={form.downtime} onChange={(e) => setForm({ ...form, downtime: e.target.value as "Ya" | "Tidak" })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="Tidak">Tidak</option>
                    <option value="Ya">Ya</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as "Proses Perbaikan" | "Selesai" })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                    <option value="Proses Perbaikan">Proses Perbaikan</option>
                    <option value="Selesai">Selesai</option>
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
