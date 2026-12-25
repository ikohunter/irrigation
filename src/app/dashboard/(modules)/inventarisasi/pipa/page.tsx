"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Plus, Download, FileText, Pencil, Trash2, X } from "lucide-react";
import { InventarisasiStickyHeader } from "@/components/inventarisasi/InventarisasiTabs";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface PipaRow {
  id: number;
  kodePipa: string;
  jenisPipa: string;
  satuan: string;
  good: number;
  average: number;
  poor: number;
  reject: number;
  stok: number;
  wilayahId: number;
  wilayah: Wilayah;
}

function fmt(n: number) {
  return new Intl.NumberFormat("id-ID").format(n ?? 0);
}

export default function PipaPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";
  const userWilayahId = session?.user?.wilayahId ?? null;
  const isAreaUser = session?.user?.role === "USER" && Boolean(userWilayahId);
  const canEditRow = (rowWilayahId: number) =>
    !session?.user || isAdmin || userWilayahId === rowWilayahId;

  const [rows, setRows] = useState<PipaRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterWilayah, setFilterWilayah] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    kodePipa: "",
    jenisPipa: "Galvanis",
    satuan: "Btg",
    good: "0",
    average: "0",
    poor: "0",
    reject: "0",
    wilayahId: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        limit: "50",
        ...(isAreaUser && userWilayahId
          ? { wilayahId: String(userWilayahId) }
          : filterWilayah
          ? { wilayahId: filterWilayah }
          : {}),
        ...(filterJenis ? { jenisPipa: filterJenis } : {}),
      });
      const res = await fetch(`/api/inventarisasi/pipa?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
    } catch {
      showToast("Gagal memuat data pipa.", "error");
    } finally {
      setLoading(false);
    }
  }, [filterWilayah, filterJenis, isAreaUser, userWilayahId, showToast]);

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
      showToast("Fitur tambah pipa hanya tersedia untuk Admin.", "error");
      return;
    }
    setEditingId(null);
    setForm({
      kodePipa: "",
      jenisPipa: "Galvanis",
      satuan: "Btg",
      good: "0",
      average: "0",
      poor: "0",
      reject: "0",
      wilayahId: !isAdmin && userWilayahId ? String(userWilayahId) : (wilayahList[0]?.id ? String(wilayahList[0].id) : ""),
    });
    setModalOpen(true);
  };

  const openEdit = (r: PipaRow) => {
    if (!ensureAuthenticated()) return;
    setEditingId(r.id);
    setForm({
      kodePipa: r.kodePipa,
      jenisPipa: r.jenisPipa,
      satuan: r.satuan,
      good: String(r.good),
      average: String(r.average),
      poor: String(r.poor),
      reject: String(r.reject),
      wilayahId: String(r.wilayahId),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/inventarisasi/pipa/${editingId}` : "/api/inventarisasi/pipa";
      const payload = editingId
        ? {
            good: Number(form.good),
            average: Number(form.average),
            poor: Number(form.poor),
            reject: Number(form.reject),
          }
        : {
            ...form,
            good: Number(form.good),
            average: Number(form.average),
            poor: Number(form.poor),
            reject: Number(form.reject),
            wilayahId: Number(form.wilayahId),
          };
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(editingId ? "Stok pipa diperbarui." : "Data pipa ditambahkan.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: PipaRow) => {
    if (!confirm(`Hapus pipa ${r.kodePipa}?`)) return;
    const res = await fetch(`/api/inventarisasi/pipa/${r.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Data pipa dihapus.");
      loadData();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-82px)] sm:h-[calc(100dvh-90px)] overflow-hidden">
      <InventarisasiStickyHeader
        title="Inventarisasi Pipa Irigasi PG 1"
        subtitle="Klasifikasi stok pipa Galvanis, HDPE, dan PE ROL EX IRRIGATOR (Good, Average, Poor, Reject)."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  rows.map((r) => ({
                    Area: r.wilayah.kode,
                    "Jenis Pipa": r.jenisPipa,
                    UoM: r.satuan,
                    Good: r.good,
                    Average: r.average,
                    Poor: r.poor,
                    Reject: r.reject,
                    "Grand Total": r.good + r.average + r.poor + r.reject,
                  })),
                  "PipaIrigasi",
                  "inventarisasi-pipa-pg1"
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
                  title: "Rekapitulasi Stok Pipa Irigasi – Estate PG 1",
                  headers: ["Area", "Jenis Pipa", "UoM", "Good", "Average", "Poor", "Reject", "Grand Total"],
                  rows: rows.map((r) => [
                    r.wilayah.kode,
                    r.jenisPipa,
                    r.satuan,
                    fmt(r.good),
                    fmt(r.average),
                    fmt(r.poor),
                    fmt(r.reject),
                    fmt(r.good + r.average + r.poor + r.reject),
                  ]),
                  fileName: "laporan-pipa-pg1",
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
                Tambah Pipa
              </button>
            )}
          </>
        }
      />

      <div className="shrink-0 bg-white rounded-xl border border-[#E3EBE3] p-2.5 sm:p-3 mb-3 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
        <select
          value={isAreaUser ? String(userWilayahId) : filterWilayah}
          disabled={isAreaUser}
          onChange={(e) => setFilterWilayah(e.target.value)}
          className="w-full sm:w-auto rounded-lg border border-[#E3EBE3] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs bg-white disabled:bg-[#F6FAF6] disabled:text-[#26352A] disabled:font-semibold"
        >
          {!isAreaUser && <option value="">Semua Area</option>}
          {wilayahList
            .filter((w) => !isAreaUser || w.id === userWilayahId)
            .map((w) => <option key={w.id} value={w.id}>{w.kode}</option>)}
        </select>
        <select value={filterJenis} onChange={(e) => setFilterJenis(e.target.value)} className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white">
          <option value="">Semua Jenis Pipa</option>
          <option value="Galvanis">Galvanis</option>
          <option value="HDPE">HDPE</option>
          <option value="PE ROL EX IRRIGATOR">PE ROL EX IRRIGATOR</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3 font-semibold w-12 text-center whitespace-nowrap border border-[#2B7A46]">No</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Area</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Jenis Pipa</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">UoM</th>
                <th className="py-2.5 px-3 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Good</th>
                <th className="py-2.5 px-3 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Average</th>
                <th className="py-2.5 px-3 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Poor</th>
                <th className="py-2.5 px-3 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Reject</th>
                <th className="py-2.5 px-3 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Grand Total</th>
                <th className="py-2.5 px-3 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Good-Average</th>
                <th className="py-2.5 px-3 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={11} className="py-8 text-center text-[#737D75]">Memuat data pipa...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={11} className="py-8 text-center text-[#737D75]">Tidak ada data pipa ditemukan.</td></tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 text-center text-[#737D75] font-medium border border-[#B3C6B7]">{idx + 1}</td>
                    <td className="py-3 px-4 font-semibold text-[#26352A] border border-[#B3C6B7]">{r.wilayah?.kode}</td>
                    <td className="py-3 px-4 font-bold text-[#145E2E] border border-[#B3C6B7]">{r.jenisPipa}</td>
                    <td className="py-3 px-4 text-[#737D75] border border-[#B3C6B7]">{r.satuan}</td>
                    <td className="py-3 px-4 text-right font-bold bg-[#D6ECFF] text-[#004E8C] border border-[#B3C6B7]">{fmt(r.good)}</td>
                    <td className="py-3 px-4 text-right font-bold bg-[#D5F5E3] text-[#006B30] border border-[#B3C6B7]">{fmt(r.average)}</td>
                    <td className="py-3 px-4 text-right font-bold bg-[#FFF8B8] text-[#6E5200] border border-[#B3C6B7]">{fmt(r.poor)}</td>
                    <td className="py-3 px-4 text-right font-bold bg-[#FFD6D6] text-[#B91C1C] border border-[#B3C6B7]">{fmt(r.reject)}</td>
                    <td className="py-3 px-4 text-right font-bold text-[#26352A] border border-[#B3C6B7]">
                      {fmt(r.good + r.average + r.poor + r.reject || r.stok)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-[#145E2E] border border-[#B3C6B7]">
                      {fmt(r.good + r.average)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap border border-[#B3C6B7]">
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
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                {editingId ? `Edit Pipa: ${form.jenisPipa}` : "Tambah Data Pipa"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="h-5 w-5 text-[#737D75]" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              {editingId ? (
                <div className="rounded-lg border border-[#D4E3D7] bg-[#F4F9F5] px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-[#66736B]">Nama / Jenis Pipa</p>
                    <p className="text-sm font-bold text-[#145E2E]">{form.jenisPipa}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-[#66736B]">Area &bull; UoM</p>
                    <p className="text-xs font-semibold text-[#26352A]">
                      {wilayahList.find((w) => String(w.id) === form.wilayahId)?.kode || "-"} &bull; {form.satuan}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold mb-1">Kode Pipa *</label>
                  <input required value={form.kodePipa} onChange={(e) => setForm({ ...form, kodePipa: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" placeholder="PIP-KJG-HDPE2" />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                {!editingId && (
                  <>
                    <div>
                      <label className="block font-semibold mb-1">Area *</label>
                      <select required disabled={!isAdmin && Boolean(userWilayahId)} value={form.wilayahId} onChange={(e) => setForm({ ...form, wilayahId: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white disabled:bg-[#F6FAF6]">
                        {wilayahList.map((w) => <option key={w.id} value={w.id}>{w.kode}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Jenis Pipa *</label>
                      <select value={form.jenisPipa} onChange={(e) => setForm({ ...form, jenisPipa: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white">
                        <option value="Galvanis">Galvanis</option>
                        <option value="HDPE">HDPE</option>
                        <option value="PE ROL EX IRRIGATOR">PE ROL EX IRRIGATOR</option>
                      </select>
                    </div>
                  </>
                )}
                <div>
                  <label className="block font-semibold mb-1 text-[#004E8C]">Good</label>
                  <input type="number" min={0} value={form.good} onChange={(e) => setForm({ ...form, good: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#006B30]">Average</label>
                  <input type="number" min={0} value={form.average} onChange={(e) => setForm({ ...form, average: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#6E5200]">Poor</label>
                  <input type="number" min={0} value={form.poor} onChange={(e) => setForm({ ...form, poor: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[#B91C1C]">Reject</label>
                  <input type="number" min={0} value={form.reject} onChange={(e) => setForm({ ...form, reject: e.target.value })} className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2" />
                </div>
              </div>
              {editingId && (
                <div className="flex items-center justify-between rounded-lg bg-[#F7FAF7] border border-[#E3EBE3] px-3 py-2">
                  <span className="font-semibold text-[#66736B]">Grand Total ({form.satuan})</span>
                  <span className="font-bold text-[#145E2E]">
                    {fmt(Number(form.good || 0) + Number(form.average || 0) + Number(form.poor || 0) + Number(form.reject || 0))}
                  </span>
                </div>
              )}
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
