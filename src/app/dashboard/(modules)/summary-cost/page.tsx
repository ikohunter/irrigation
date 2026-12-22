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
  Wallet,
  Fuel,
  Wrench,
  Settings2,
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

interface UnitOpt {
  id: number;
  kodeUnit: string;
  merek?: string;
  namaUnit?: string;
}

interface CostRow {
  id: number;
  tanggal: string;
  kategori: "Solar" | "Perawatan Engine" | "Perbaikan Irrigator" | "Operasional";
  wilayahId: number;
  wilayah: Wilayah;
  engineId: number | null;
  engine: { kodeUnit: string; merek: string } | null;
  irrigatorId: number | null;
  irrigator: { kodeUnit: string; namaUnit: string } | null;
  nominal: string;
  keterangan: string | null;
}

const PIE_COLORS = ["#1B7A3D", "#66BB6A", "#EAB308", "#81C784"];

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E3EBE3",
  borderRadius: "12px",
  boxShadow: "0 8px 24px rgba(38, 53, 42, 0.08)",
  fontSize: "12px",
  color: "#26352A",
};

function formatIDR(val: number) {
  return `Rp ${val.toLocaleString("id-ID")}`;
}

export default function SummaryCostPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";

  const [rows, setRows] = useState<CostRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [engineList, setEngineList] = useState<UnitOpt[]>([]);
  const [irrigatorList, setIrrigatorList] = useState<UnitOpt[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [summary, setSummary] = useState({
    totalNominal: 0,
    totalSolar: 0,
    totalPerawatanEngine: 0,
    totalPerbaikanIrrigator: 0,
    totalOperasional: 0,
  });
  const [charts, setCharts] = useState<{
    byKategori: Array<{ name: string; value: number }>;
    byWilayah: Array<{ name: string; nominal: number }>;
    byBulan: Array<{ name: string; nominal: number }>;
  }>({ byKategori: [], byWilayah: [], byBulan: [] });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<CostRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    kategori: "Solar" as "Solar" | "Perawatan Engine" | "Perbaikan Irrigator" | "Operasional",
    wilayahId: "",
    engineId: "",
    irrigatorId: "",
    nominal: "",
    keterangan: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "10" });
      if (search) params.set("search", search);
      if (filterKategori) params.set("kategori", filterKategori);
      if (filterWilayah) params.set("wilayahId", filterWilayah);

      const [resData, resWilayah, resEng, resIrr] = await Promise.all([
        fetch(`/api/summary-cost?${params.toString()}`),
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
          totalNominal: 0,
          totalSolar: 0,
          totalPerawatanEngine: 0,
          totalPerbaikanIrrigator: 0,
          totalOperasional: 0,
        }
      );
      setCharts(jsonData.charts || { byKategori: [], byWilayah: [], byBulan: [] });
      setWilayahList(jsonWilayah.data || []);
      setEngineList(jsonEng.data || []);
      setIrrigatorList(jsonIrr.data || []);
    } catch {
      showToast("Gagal memuat data biaya operasional.", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterKategori, filterWilayah, showToast]);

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
      kategori: "Solar",
      wilayahId: wilayahList[0]?.id ? String(wilayahList[0].id) : "",
      engineId: "",
      irrigatorId: "",
      nominal: "",
      keterangan: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (row: CostRow) => {
    if (!ensureAuthenticated()) return;
    setEditingRow(row);
    setForm({
      tanggal: row.tanggal.slice(0, 10),
      kategori: row.kategori,
      wilayahId: String(row.wilayahId),
      engineId: row.engineId ? String(row.engineId) : "",
      irrigatorId: row.irrigatorId ? String(row.irrigatorId) : "",
      nominal: String(row.nominal),
      keterangan: row.keterangan || "",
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
        nominal: Number(form.nominal),
      };
      const url = editingRow ? `/api/summary-cost/${editingRow.id}` : "/api/summary-cost";
      const res = await fetch(url, {
        method: editingRow ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan biaya.");
      showToast(editingRow ? "Catatan biaya diperbarui." : "Biaya operasional dicatat.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Terjadi kesalahan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: CostRow) => {
    if (!ensureAuthenticated()) return;
    if (!confirm(`Hapus catatan biaya ${row.kategori} (${formatIDR(Number(row.nominal))})?`)) return;
    const res = await fetch(`/api/summary-cost/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Catatan biaya dihapus.");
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
        Kategori: r.kategori,
        Wilayah: r.wilayah?.kode || "-",
        Unit: r.engine?.kodeUnit || r.irrigator?.kodeUnit || "-",
        "Nominal (Rp)": Number(r.nominal),
        Keterangan: r.keterangan || "-",
      })),
      "Summary Cost",
      "summary-cost-pg1"
    );
  };

  const handleExportPDF = () => {
    exportToPDF({
      title: "Ringkasan Biaya Operasional Irigasi Estate PG 1",
      subtitle: `Total Biaya: ${formatIDR(summary.totalNominal)} | Solar: ${formatIDR(summary.totalSolar)}`,
      headers: ["No", "Tanggal", "Kategori", "Wilayah", "Unit", "Nominal (Rp)", "Keterangan"],
      rows: rows.map((r, i) => [
        String(i + 1),
        formatDateID(r.tanggal),
        r.kategori,
        r.wilayah?.kode || "-",
        r.engine?.kodeUnit || r.irrigator?.kodeUnit || "-",
        formatIDR(Number(r.nominal)),
        r.keterangan || "-",
      ]),
      fileName: "laporan-summary-cost",
    });
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Ringkasan Biaya Operasional (Summary Cost)</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Pemantauan dan pengendalian biaya solar, perawatan engine, perbaikan irrigator, serta operasional per wilayah.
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
            Catat Biaya
          </button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Total Biaya Operasional</p>
            <p className="text-base font-bold text-[#145E2E]">{formatIDR(summary.totalNominal)}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <Fuel className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Biaya Solar</p>
            <p className="text-base font-bold text-[#26352A]">{formatIDR(summary.totalSolar)}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <Settings2 className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Perawatan Engine</p>
            <p className="text-base font-bold text-[#26352A]">
              {formatIDR(summary.totalPerawatanEngine)}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-[#E8F5E9] flex items-center justify-center shrink-0">
            <Wrench className="h-5 w-5 text-[#1B7A3D]" />
          </div>
          <div>
            <p className="text-xs text-[#737D75]">Perbaikan Irrigator</p>
            <p className="text-base font-bold text-[#26352A]">
              {formatIDR(summary.totalPerbaikanIrrigator)}
            </p>
          </div>
        </div>
      </div>

      {/* Grafik */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
          <h3 className="text-sm font-bold text-[#26352A] mb-4">Pengeluaran per Wilayah</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.byWilayah}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3EBE3" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#737D75" }} />
                <YAxis tick={{ fontSize: 11, fill: "#737D75" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="nominal" name="Nominal (Rp)" fill="#1B7A3D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E3EBE3] p-5">
          <h3 className="text-sm font-bold text-[#26352A] mb-4">Proporsi Biaya per Kategori</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.byKategori}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={3}
                >
                  {charts.byKategori.map((_, idx) => (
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
            placeholder="Cari keterangan, kategori, atau kode unit..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={filterKategori}
          onChange={(e) => {
            setPage(1);
            setFilterKategori(e.target.value);
          }}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="">Semua Kategori</option>
          <option value="Solar">Solar</option>
          <option value="Perawatan Engine">Perawatan Engine</option>
          <option value="Perbaikan Irrigator">Perbaikan Irrigator</option>
          <option value="Operasional">Operasional</option>
        </select>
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
      </div>

      {/* Tabel */}
      <div className="bg-white rounded-xl border border-[#E3EBE3] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#E8F5E9] border-b border-[#E3EBE3] text-[#26352A]">
              <tr>
                <th className="py-3 px-4 font-semibold w-12 text-center">No</th>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">Kategori</th>
                <th className="py-3 px-4 font-semibold">Wilayah</th>
                <th className="py-3 px-4 font-semibold">Unit Terkait</th>
                <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                <th className="py-3 px-4 font-semibold">Keterangan</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#737D75]">
                    Memuat data biaya operasional...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#737D75]">
                    Belum ada catatan biaya operasional.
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
                      <span className="inline-flex rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#145E2E]">
                        {r.kategori}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold">{r.wilayah?.kode}</td>
                    <td className="py-3 px-4 text-[#737D75]">
                      {r.engine?.kodeUnit || r.irrigator?.kodeUnit || "-"}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-[#145E2E]">
                      {formatIDR(Number(r.nominal))}
                    </td>
                    <td className="py-3 px-4 text-[#737D75]">{r.keterangan || "-"}</td>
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
                {editingRow ? "Edit Biaya Operasional" : "Catat Biaya Operasional"}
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
                  <label className="block font-semibold mb-1">Kategori Biaya *</label>
                  <select
                    value={form.kategori}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        kategori: e.target.value as
                          | "Solar"
                          | "Perawatan Engine"
                          | "Perbaikan Irrigator"
                          | "Operasional",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Solar">Solar</option>
                    <option value="Perawatan Engine">Perawatan Engine</option>
                    <option value="Perbaikan Irrigator">Perbaikan Irrigator</option>
                    <option value="Operasional">Operasional</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                <div>
                  <label className="block font-semibold mb-1">Nominal (Rp) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.nominal}
                    onChange={(e) => setForm({ ...form, nominal: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Engine (Opsional)</label>
                  <select
                    value={form.engineId}
                    onChange={(e) => setForm({ ...form, engineId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">-- Tidak Ada --</option>
                    {engineList.map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.kodeUnit}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Irrigator (Opsional)</label>
                  <select
                    value={form.irrigatorId}
                    onChange={(e) => setForm({ ...form, irrigatorId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">-- Tidak Ada --</option>
                    {irrigatorList.map((irr) => (
                      <option key={irr.id} value={irr.id}>
                        {irr.kodeUnit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Keterangan</label>
                <textarea
                  rows={2}
                  value={form.keterangan}
                  onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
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
