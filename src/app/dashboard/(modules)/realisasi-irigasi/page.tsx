"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import {
  Plus,
  Search,
  Download,
  Printer,
  Edit3,
  Trash2,
  X,
  Droplets,
  CheckCircle2,
  Clock,
  Target,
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
} from "recharts";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";
import { formatDateID } from "@/lib/utils";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface EngineOpt {
  id: number;
  kodeUnit: string;
  merek: string;
}

interface IrrigatorOpt {
  id: number;
  kodeUnit: string;
  namaUnit: string;
}

interface RealisasiRow {
  id: number;
  tanggal: string;
  wilayahId: number;
  wilayah: Wilayah;
  engineId: number | null;
  engine: { kodeUnit: string; merek: string } | null;
  irrigatorId: number | null;
  irrigator: { kodeUnit: string; namaUnit: string } | null;
  kegiatan: string;
  targetHa: string;
  realisasiHa: string;
  jamOperasi: string | null;
  status: "Berjalan" | "Selesai" | "Tertunda";
  catatan: string | null;
}

const PIE_COLORS = ["#1B7A3D", "#EAB308", "#EF4444"];

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E3EBE3",
  borderRadius: "12px",
  boxShadow: "0 8px 24px rgba(38, 53, 42, 0.08)",
  fontSize: "12px",
  color: "#26352A",
};

export default function RealisasiIrigasiPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";

  const [rows, setRows] = useState<RealisasiRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [engineList, setEngineList] = useState<EngineOpt[]>([]);
  const [irrigatorList, setIrrigatorList] = useState<IrrigatorOpt[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [summary, setSummary] = useState({
    totalTargetHa: 0,
    totalRealisasiHa: 0,
    totalJamOperasi: 0,
    persentaseCapaian: 0,
  });
  const [charts, setCharts] = useState<{
    byWilayah: Array<{ name: string; targetHa: number; realisasiHa: number }>;
    byStatus: Array<{ name: string; value: number }>;
  }>({ byWilayah: [], byStatus: [] });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<RealisasiRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    wilayahId: "",
    engineId: "",
    irrigatorId: "",
    kegiatan: "",
    targetHa: "",
    realisasiHa: "",
    jamOperasi: "",
    status: "Selesai" as "Berjalan" | "Selesai" | "Tertunda",
    catatan: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "10" });
      if (search) params.set("search", search);
      if (filterWilayah) params.set("wilayahId", filterWilayah);
      if (filterStatus) params.set("status", filterStatus);

      const [resData, resWilayah, resEng, resIrr] = await Promise.all([
        fetch(`/api/realisasi?${params.toString()}`),
        fetch("/api/wilayah"),
        fetch("/api/inventarisasi/engine?limit=200"),
        fetch("/api/inventarisasi/irrigator?limit=200"),
      ]);

      const jsonData = await resData.json();
      const jsonWilayah = await resWilayah.json();
      const jsonEng = await resEng.json();
      const jsonIrr = await resIrr.json();

      setRows(jsonData.data || []);
      setTotalPages(jsonData.pagination?.totalPages || 1);
      setSummary(
        jsonData.summary || {
          totalTargetHa: 0,
          totalRealisasiHa: 0,
          totalJamOperasi: 0,
          persentaseCapaian: 0,
        }
      );
      setCharts(jsonData.charts || { byWilayah: [], byStatus: [] });
      setWilayahList(jsonWilayah.data || []);
      setEngineList(jsonEng.data || []);
      setIrrigatorList(jsonIrr.data || []);
    } catch {
      showToast("Gagal memuat data realisasi irigasi.", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterWilayah, filterStatus, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreateModal = () => {
    if (!ensureAuthenticated()) return;
    setEditingRow(null);
    setForm({
      tanggal: new Date().toISOString().slice(0, 10),
      wilayahId: wilayahList[0]?.id ? String(wilayahList[0].id) : "",
      engineId: "",
      irrigatorId: "",
      kegiatan: "",
      targetHa: "",
      realisasiHa: "",
      jamOperasi: "",
      status: "Selesai",
      catatan: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (row: RealisasiRow) => {
    if (!ensureAuthenticated()) return;
    setEditingRow(row);
    setForm({
      tanggal: row.tanggal.slice(0, 10),
      wilayahId: String(row.wilayahId),
      engineId: row.engineId ? String(row.engineId) : "",
      irrigatorId: row.irrigatorId ? String(row.irrigatorId) : "",
      kegiatan: row.kegiatan,
      targetHa: String(row.targetHa),
      realisasiHa: String(row.realisasiHa),
      jamOperasi: row.jamOperasi ? String(row.jamOperasi) : "",
      status: row.status,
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
        wilayahId: Number(form.wilayahId),
        engineId: form.engineId ? Number(form.engineId) : null,
        irrigatorId: form.irrigatorId ? Number(form.irrigatorId) : null,
        targetHa: Number(form.targetHa),
        realisasiHa: Number(form.realisasiHa),
        jamOperasi: form.jamOperasi ? Number(form.jamOperasi) : null,
      };
      const url = editingRow ? `/api/realisasi/${editingRow.id}` : "/api/realisasi";
      const res = await fetch(url, {
        method: editingRow ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan data.");
      showToast(editingRow ? "Data realisasi diperbarui." : "Data realisasi ditambahkan.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: RealisasiRow) => {
    if (!ensureAuthenticated()) return;
    if (!confirm(`Hapus data realisasi "${row.kegiatan}"?`)) return;
    const res = await fetch(`/api/realisasi/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Data realisasi dihapus.");
      loadData();
    } else {
      const json = await res.json().catch(() => ({}));
      showToast(json.error || "Gagal menghapus data.", "error");
    }
  };

  const handleExportExcel = () => {
    exportToExcel(
      rows.map((r, i) => ({
        No: i + 1,
        Tanggal: formatDateID(r.tanggal),
        Wilayah: r.wilayah?.kode || "-",
        Kegiatan: r.kegiatan,
        Engine: r.engine?.kodeUnit || "-",
        Irrigator: r.irrigator?.kodeUnit || "-",
        "Target (Ha)": Number(r.targetHa),
        "Realisasi (Ha)": Number(r.realisasiHa),
        "Jam Operasi": r.jamOperasi ? Number(r.jamOperasi) : 0,
        Status: r.status,
      })),
      "Realisasi Irigasi",
      "realisasi-irigasi-pg1"
    );
  };

  const handleExportPDF = () => {
    exportToPDF({
      title: "Laporan Realisasi Irigasi Estate PG 1",
      subtitle: `Total Target: ${summary.totalTargetHa} Ha | Total Realisasi: ${summary.totalRealisasiHa} Ha (${summary.persentaseCapaian}%)`,
      headers: ["No", "Tanggal", "Wilayah", "Kegiatan", "Target (Ha)", "Realisasi (Ha)", "Status"],
      rows: rows.map((r, i) => [
        String(i + 1),
        formatDateID(r.tanggal),
        r.wilayah?.kode || "-",
        r.kegiatan,
        String(r.targetHa),
        String(r.realisasiHa),
        r.status,
      ]),
      fileName: "laporan-realisasi-irigasi",
    });
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Sistem Realisasi Irigasi</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Pemantauan target, pencapaian luasan (Ha), dan jam operasional kegiatan irigasi Estate PG 1.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold text-[#26352A] hover:bg-[#F6FAF6] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1B7A3D]" />
            Ekspor Excel
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold text-[#26352A] hover:bg-[#F6FAF6] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[#1B7A3D]" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Input Realisasi
          </button>
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <Target className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Total Target</p>
            <p className="text-lg font-bold text-[#26352A]">{summary.totalTargetHa} Ha</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <Droplets className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Total Realisasi</p>
            <p className="text-lg font-bold text-[#145E2E]">{summary.totalRealisasiHa} Ha</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Capaian Target</p>
            <p className="text-lg font-bold text-[#26352A]">{summary.persentaseCapaian}%</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Total Jam Operasi</p>
            <p className="text-lg font-bold text-[#26352A]">{summary.totalJamOperasi} Jam</p>
          </div>
        </div>
      </div>

      {/* Grafik */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
          <h3 className="text-sm font-bold text-[#26352A] mb-4">
            Target vs Realisasi per Wilayah (Ha)
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byWilayah}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE3" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#737D75" }} />
                <YAxis tick={{ fontSize: 12, fill: "#737D75" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="targetHa" name="Target (Ha)" fill="#81C784" radius={[6, 6, 0, 0]} />
                <Bar dataKey="realisasiHa" name="Realisasi (Ha)" fill="#1B7A3D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
          <h3 className="text-sm font-bold text-[#26352A] mb-4">Status Kegiatan Irigasi</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.byStatus}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={3}
                  label
                >
                  {charts.byStatus.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Cari kegiatan, unit engine/irrigator, atau catatan..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={filterWilayah}
          onChange={(e) => {
            setPage(1);
            setFilterWilayah(e.target.value);
          }}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Wilayah</option>
          {wilayahList.map((w) => (
            <option key={w.id} value={w.id}>
              {w.kode} - {w.nama}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => {
            setPage(1);
            setFilterStatus(e.target.value);
          }}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Status</option>
          <option value="Selesai">Selesai</option>
          <option value="Berjalan">Berjalan</option>
          <option value="Tertunda">Tertunda</option>
        </select>
      </div>

      {/* Tabel */}
      <div className="bg-white rounded-xl border border-[#E3EBE3] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#E8F5E9] border-b border-[#E3EBE3] text-[#26352A]">
              <tr>
                <th className="py-3 px-4 font-semibold w-12 text-center">No</th>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">Wilayah</th>
                <th className="py-3 px-4 font-semibold">Kegiatan & Unit</th>
                <th className="py-3 px-4 font-semibold text-right">Target (Ha)</th>
                <th className="py-3 px-4 font-semibold text-right">Realisasi (Ha)</th>
                <th className="py-3 px-4 font-semibold text-right">Jam Operasi</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-[#737D75]">
                    Memuat data realisasi irigasi...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-[#737D75]">
                    Belum ada data realisasi irigasi.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-3 px-4 text-center text-[#737D75] font-medium">
                      {(page - 1) * 10 + idx + 1}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{formatDateID(r.tanggal)}</td>
                    <td className="py-3 px-4 font-semibold text-[#145E2E]">{r.wilayah?.kode}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#26352A]">{r.kegiatan}</p>
                      <p className="text-[11px] text-[#737D75]">
                        {[r.engine?.kodeUnit, r.irrigator?.kodeUnit].filter(Boolean).join(" • ") || "-"}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right">{Number(r.targetHa).toFixed(2)}</td>
                    <td className="py-3 px-4 text-right font-bold text-[#145E2E]">
                      {Number(r.realisasiHa).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {r.jamOperasi ? `${Number(r.jamOperasi).toFixed(1)} j` : "-"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.status === "Selesai"
                            ? "bg-[#E8F5E9] text-[#145E2E]"
                            : r.status === "Berjalan"
                            ? "bg-[#FFE477]/40 text-[#6E5300]"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="p-1 text-[#1B7A3D] hover:text-[#145E2E] mr-1 cursor-pointer"
                        title="Edit"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                          title="Hapus"
                        >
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

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-[#E3EBE3] flex items-center justify-between text-xs text-[#737D75]">
          <span>
            Halaman {page} dari {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E3EBE3] px-3 py-1 disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-[#E3EBE3] px-3 py-1 disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* Modal Form */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                {editingRow ? "Edit Realisasi Irigasi" : "Input Realisasi Irigasi"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Wilayah *</label>
                  <select
                    required
                    value={form.wilayahId}
                    onChange={(e) => setForm({ ...form, wilayahId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    {wilayahList.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.kode} - {w.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Nama Kegiatan / Blok *</label>
                <input
                  required
                  placeholder="Contoh: Penyiraman Blok A12"
                  value={form.kegiatan}
                  onChange={(e) => setForm({ ...form, kegiatan: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Unit Engine (Opsional)</label>
                  <select
                    value={form.engineId}
                    onChange={(e) => setForm({ ...form, engineId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">-- Pilih Engine --</option>
                    {engineList.map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.kodeUnit} ({eng.merek})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Unit Irrigator (Opsional)</label>
                  <select
                    value={form.irrigatorId}
                    onChange={(e) => setForm({ ...form, irrigatorId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">-- Pilih Irrigator --</option>
                    {irrigatorList.map((irr) => (
                      <option key={irr.id} value={irr.id}>
                        {irr.kodeUnit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Target (Ha) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.targetHa}
                    onChange={(e) => setForm({ ...form, targetHa: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Realisasi (Ha) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.realisasiHa}
                    onChange={(e) => setForm({ ...form, realisasiHa: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jam Operasi</label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.jamOperasi}
                    onChange={(e) => setForm({ ...form, jamOperasi: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as "Berjalan" | "Selesai" | "Tertunda",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="Selesai">Selesai</option>
                  <option value="Berjalan">Berjalan</option>
                  <option value="Tertunda">Tertunda</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Catatan</label>
                <textarea
                  rows={2}
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Data"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
