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
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  BellRing,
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

interface UnitOpt {
  id: number;
  kodeUnit: string;
  merek?: string;
  namaUnit?: string;
}

interface EarlyWarningRow {
  id: number;
  tanggal: string;
  kategoriUnit: "Engine" | "Irrigator";
  engineId: number | null;
  engine: { kodeUnit: string; merek: string; wilayah: { kode: string } } | null;
  irrigatorId: number | null;
  irrigator: { kodeUnit: string; namaUnit: string; wilayah: { kode: string } } | null;
  tingkat: "Normal" | "Perlu Perhatian" | "Kondisi Kritis";
  judul: string;
  deskripsi: string | null;
  statusPenanganan: "Terbuka" | "Ditangani" | "Selesai";
}

const TINGKAT_COLORS = ["#1B7A3D", "#EAB308", "#EF4444"];

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E3EBE3",
  borderRadius: "12px",
  boxShadow: "0 8px 24px rgba(38, 53, 42, 0.08)",
  fontSize: "12px",
  color: "#26352A",
};

export default function EarlyWarningPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";

  const [rows, setRows] = useState<EarlyWarningRow[]>([]);
  const [engineList, setEngineList] = useState<UnitOpt[]>([]);
  const [irrigatorList, setIrrigatorList] = useState<UnitOpt[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filterTingkat, setFilterTingkat] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [summary, setSummary] = useState({
    totalKritis: 0,
    totalPerhatian: 0,
    totalNormal: 0,
    totalTerbuka: 0,
  });
  const [charts, setCharts] = useState<{
    byTingkat: Array<{ name: string; value: number }>;
    byStatus: Array<{ name: string; value: number }>;
  }>({ byTingkat: [], byStatus: [] });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<EarlyWarningRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    kategoriUnit: "Engine" as "Engine" | "Irrigator",
    engineId: "",
    irrigatorId: "",
    tingkat: "Perlu Perhatian" as "Normal" | "Perlu Perhatian" | "Kondisi Kritis",
    judul: "",
    deskripsi: "",
    statusPenanganan: "Terbuka" as "Terbuka" | "Ditangani" | "Selesai",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "10" });
      if (search) params.set("search", search);
      if (filterTingkat) params.set("tingkat", filterTingkat);
      if (filterStatus) params.set("statusPenanganan", filterStatus);

      const [resData, resEng, resIrr] = await Promise.all([
        fetch(`/api/early-warning?${params.toString()}`),
        fetch("/api/inventarisasi/engine?limit=200"),
        fetch("/api/inventarisasi/irrigator?limit=200"),
      ]);

      const jsonData = await resData.json();
      const jsonEng = await resEng.json();
      const jsonIrr = await resIrr.json();

      setRows(jsonData.data || []);
      setTotalPages(jsonData.pagination?.totalPages || 1);
      setSummary(
        jsonData.summary || {
          totalKritis: 0,
          totalPerhatian: 0,
          totalNormal: 0,
          totalTerbuka: 0,
        }
      );
      setCharts(jsonData.charts || { byTingkat: [], byStatus: [] });
      setEngineList(jsonEng.data || []);
      setIrrigatorList(jsonIrr.data || []);
    } catch {
      showToast("Gagal memuat data early warning.", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterTingkat, filterStatus, showToast]);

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
      kategoriUnit: "Engine",
      engineId: engineList[0]?.id ? String(engineList[0].id) : "",
      irrigatorId: irrigatorList[0]?.id ? String(irrigatorList[0].id) : "",
      tingkat: "Perlu Perhatian",
      judul: "",
      deskripsi: "",
      statusPenanganan: "Terbuka",
    });
    setModalOpen(true);
  };

  const openEditModal = (row: EarlyWarningRow) => {
    if (!ensureAuthenticated()) return;
    setEditingRow(row);
    setForm({
      tanggal: row.tanggal.slice(0, 10),
      kategoriUnit: row.kategoriUnit,
      engineId: row.engineId ? String(row.engineId) : "",
      irrigatorId: row.irrigatorId ? String(row.irrigatorId) : "",
      tingkat: row.tingkat,
      judul: row.judul,
      deskripsi: row.deskripsi || "",
      statusPenanganan: row.statusPenanganan,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = editingRow
        ? {
            tingkat: form.tingkat,
            statusPenanganan: form.statusPenanganan,
            judul: form.judul,
            deskripsi: form.deskripsi || null,
          }
        : {
            tanggal: form.tanggal,
            kategoriUnit: form.kategoriUnit,
            engineId: form.kategoriUnit === "Engine" && form.engineId ? Number(form.engineId) : null,
            irrigatorId:
              form.kategoriUnit === "Irrigator" && form.irrigatorId ? Number(form.irrigatorId) : null,
            tingkat: form.tingkat,
            judul: form.judul,
            deskripsi: form.deskripsi || null,
            statusPenanganan: form.statusPenanganan,
          };

      const url = editingRow ? `/api/early-warning/${editingRow.id}` : "/api/early-warning";
      const res = await fetch(url, {
        method: editingRow ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan peringatan.");
      showToast(editingRow ? "Peringatan dini diperbarui." : "Peringatan dini dicatat.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: EarlyWarningRow) => {
    if (!ensureAuthenticated()) return;
    if (!confirm(`Hapus peringatan "${row.judul}"?`)) return;
    const res = await fetch(`/api/early-warning/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Peringatan dini dihapus.");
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
        Kategori: r.kategoriUnit,
        Unit: r.engine?.kodeUnit || r.irrigator?.kodeUnit || "-",
        Wilayah: r.engine?.wilayah?.kode || r.irrigator?.wilayah?.kode || "-",
        Tingkat: r.tingkat,
        Judul: r.judul,
        Status: r.statusPenanganan,
      })),
      "Early Warning Unit",
      "early-warning-pg1"
    );
  };

  const handleExportPDF = () => {
    exportToPDF({
      title: "Laporan Early Warning Unit Irigasi Estate PG 1",
      subtitle: `Kritis: ${summary.totalKritis} | Perlu Perhatian: ${summary.totalPerhatian} | Normal: ${summary.totalNormal}`,
      headers: ["No", "Tanggal", "Unit", "Tingkat", "Judul Peringatan", "Status"],
      rows: rows.map((r, i) => [
        String(i + 1),
        formatDateID(r.tanggal),
        r.engine?.kodeUnit || r.irrigator?.kodeUnit || r.kategoriUnit,
        r.tingkat,
        r.judul,
        r.statusPenanganan,
      ]),
      fileName: "laporan-early-warning",
    });
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Sistem Peringatan Dini (Early Warning)</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Pemantauan kondisi abnormal, indikasi kerusakan unit Engine & Irrigator, serta tindak lanjut operasional.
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
            Laporkan Peringatan
          </button>
        </div>
      </div>

      {/* Ringkasan Indikator Hijau / Kuning / Merah */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-red-200 p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
            <ShieldAlert className="h-5 w-5 text-red-600" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Kondisi Kritis (Merah)</p>
            <p className="text-lg font-bold text-red-700">{summary.totalKritis}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#FFE477] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#FFE477]/40 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5 text-[#8A6700]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Perlu Perhatian (Kuning)</p>
            <p className="text-lg font-bold text-[#6E5300]">{summary.totalPerhatian}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Normal (Hijau)</p>
            <p className="text-lg font-bold text-[#145E2E]">{summary.totalNormal}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <BellRing className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Menunggu Tindak Lanjut</p>
            <p className="text-lg font-bold text-[#26352A]">{summary.totalTerbuka}</p>
          </div>
        </div>
      </div>

      {/* Grafik */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
          <h3 className="text-sm font-bold text-[#26352A] mb-4">Distribusi Tingkat Peringatan</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.byTingkat}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={3}
                  label
                >
                  {charts.byTingkat.map((_, idx) => (
                    <Cell key={idx} fill={TINGKAT_COLORS[idx % TINGKAT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
          <h3 className="text-sm font-bold text-[#26352A] mb-4">Status Penanganan Unit</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE3" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#737D75" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#737D75" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="value" name="Jumlah" fill="#1B7A3D" radius={[6, 6, 0, 0]} />
              </BarChart>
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
            placeholder="Cari kode unit, judul peringatan, atau deskripsi..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={filterTingkat}
          onChange={(e) => {
            setPage(1);
            setFilterTingkat(e.target.value);
          }}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Tingkat</option>
          <option value="Kondisi Kritis">Kondisi Kritis (Merah)</option>
          <option value="Perlu Perhatian">Perlu Perhatian (Kuning)</option>
          <option value="Normal">Normal (Hijau)</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => {
            setPage(1);
            setFilterStatus(e.target.value);
          }}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Status Penanganan</option>
          <option value="Terbuka">Terbuka</option>
          <option value="Ditangani">Ditangani</option>
          <option value="Selesai">Selesai</option>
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
                <th className="py-3 px-4 font-semibold">Unit & Wilayah</th>
                <th className="py-3 px-4 font-semibold">Tingkat</th>
                <th className="py-3 px-4 font-semibold">Judul & Keterangan</th>
                <th className="py-3 px-4 font-semibold">Penanganan</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#737D75]">
                    Memuat data peringatan dini...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#737D75]">
                    Belum ada catatan peringatan dini.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-3 px-4 text-center text-[#737D75] font-medium">
                      {(page - 1) * 10 + idx + 1}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{formatDateID(r.tanggal)}</td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#145E2E]">
                        {r.engine?.kodeUnit || r.irrigator?.kodeUnit || r.kategoriUnit}
                      </p>
                      <p className="text-[11px] text-[#737D75]">
                        {r.kategoriUnit} • {r.engine?.wilayah?.kode || r.irrigator?.wilayah?.kode || "-"}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.tingkat === "Normal"
                            ? "bg-[#E8F5E9] text-[#145E2E]"
                            : r.tingkat === "Perlu Perhatian"
                            ? "bg-[#FFE477]/50 text-[#6E5300]"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {r.tingkat}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#26352A]">{r.judul}</p>
                      {r.deskripsi && <p className="text-[11px] text-[#737D75]">{r.deskripsi}</p>}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.statusPenanganan === "Selesai"
                            ? "bg-[#E8F5E9] text-[#145E2E]"
                            : r.statusPenanganan === "Ditangani"
                            ? "bg-[#FFE477]/50 text-[#6E5300]"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {r.statusPenanganan}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="p-1 text-[#1B7A3D] hover:text-[#145E2E] mr-1 cursor-pointer"
                        title="Update Status"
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
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                {editingRow ? "Update Peringatan Dini" : "Laporkan Peringatan Dini"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              {!editingRow && (
                <>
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
                      <label className="block font-semibold mb-1">Kategori Unit *</label>
                      <select
                        value={form.kategoriUnit}
                        onChange={(e) =>
                          setForm({ ...form, kategoriUnit: e.target.value as "Engine" | "Irrigator" })
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                      >
                        <option value="Engine">Engine</option>
                        <option value="Irrigator">Irrigator</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Pilih Unit *</label>
                    {form.kategoriUnit === "Engine" ? (
                      <select
                        required
                        value={form.engineId}
                        onChange={(e) => setForm({ ...form, engineId: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                      >
                        {engineList.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.kodeUnit} ({u.merek})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        required
                        value={form.irrigatorId}
                        onChange={(e) => setForm({ ...form, irrigatorId: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                      >
                        {irrigatorList.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.kodeUnit} ({u.namaUnit})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tingkat Peringatan *</label>
                  <select
                    value={form.tingkat}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tingkat: e.target.value as "Normal" | "Perlu Perhatian" | "Kondisi Kritis",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Normal">Normal (Hijau)</option>
                    <option value="Perlu Perhatian">Perlu Perhatian (Kuning)</option>
                    <option value="Kondisi Kritis">Kondisi Kritis (Merah)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status Penanganan *</label>
                  <select
                    value={form.statusPenanganan}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        statusPenanganan: e.target.value as "Terbuka" | "Ditangani" | "Selesai",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Terbuka">Terbuka</option>
                    <option value="Ditangani">Ditangani</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Judul Peringatan *</label>
                <input
                  required
                  placeholder="Contoh: Suhu radiator tinggi / Tekanan pompa turun"
                  value={form.judul}
                  onChange={(e) => setForm({ ...form, judul: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Deskripsi / Tindakan</label>
                <textarea
                  rows={3}
                  value={form.deskripsi}
                  onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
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
