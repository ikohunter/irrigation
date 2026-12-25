"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Users, MapPin, FileSpreadsheet, History, Plus, Upload, Download, ShieldAlert, Pencil, X, FileText, Save, BarChart3, Search } from "lucide-react";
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
import { formatDateTimeID } from "@/lib/utils";
import { DEFAULT_PDF_SETTINGS, type PdfSettings } from "@/lib/pdf-settings";

interface UserRow {
  id: number;
  username: string;
  email: string;
  name: string;
  jabatan: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  role: { id: number; name: "ADMIN" | "USER" };
  wilayah: { id: number; kode: string; nama: string } | null;
}

interface WilayahRow {
  id: number;
  kode: string;
  nama: string;
  estate: string;
  luasHa: string | number | null;
}

interface LogRow {
  id: number;
  action: string;
  module: string;
  details: string | null;
  createdAt: string;
  user: { name: string; username: string } | null;
}

export default function PengaturanAdminPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"users" | "wilayah" | "excel" | "pdf" | "logs">("users");
  const [pdfSettings, setPdfSettings] = useState<PdfSettings>(DEFAULT_PDF_SETTINGS);
  const [savingPdf, setSavingPdf] = useState(false);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [wilayah, setWilayah] = useState<WilayahRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [userModal, setUserModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const [logUserFilter, setLogUserFilter] = useState("");
  const [logModuleFilter, setLogModuleFilter] = useState("");
  const [logActionFilter, setLogActionFilter] = useState("");
  const [importResult, setImportResult] = useState<{
    sheetsFound: string[];
    chartsDetected?: number;
    visualSheetsFound?: string[];
    wilayahImported: number;
    engineImported: number;
    irrigatorImported: number;
    pipaImported: number;
    kalibrasiTangkiImported?: number;
    kalibrasiEngineImported?: number;
    perbaikanImported?: number;
    errors: string[];
  } | null>(null);
  const [excelPreview, setExcelPreview] = useState<{
    kesiapanEngine: Array<{ area: string; Ready: number; Perbaikan: number; Dipinjam: number; FADA: number }>;
    kesiapanIrrigator: Array<{ area: string; Ready: number; Perbaikan: number; Dipinjam: number; FADA: number }>;
    engineCapability: Array<{ name: string; value: number }>;
    irrigatorCapability: Array<{ name: string; value: number }>;
  } | null>(null);

  const [newUser, setNewUser] = useState({
    username: "",
    email: "",
    name: "",
    password: "",
    jabatan: "",
    roleName: "USER" as "ADMIN" | "USER",
    wilayahId: "",
  });

  const loadData = useCallback(async () => {
    try {
      const [uRes, wRes, lRes, pRes, sRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/wilayah"),
        fetch("/api/activity-logs"),
        fetch("/api/admin/pdf-settings"),
        fetch("/api/inventarisasi/summary"),
      ]);
      if (uRes.ok) setUsers((await uRes.json()).data ?? []);
      if (wRes.ok) setWilayah((await wRes.json()).data ?? []);
      if (lRes.ok) setLogs((await lRes.json()).data ?? []);
      if (pRes.ok) setPdfSettings((await pRes.json()).data ?? DEFAULT_PDF_SETTINGS);
      if (sRes.ok) {
        const sj = await sRes.json();
        setExcelPreview({
          kesiapanEngine: sj.kesiapanEngine?.total ?? [],
          kesiapanIrrigator: sj.kesiapanIrrigator?.total ?? [],
          engineCapability: sj.engineCapability ?? [],
          irrigatorCapability: sj.irrigatorCapability ?? [],
        });
      }
    } catch {
      showToast("Gagal memuat pengaturan.", "error");
    }
  }, [showToast]);

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "ADMIN") {
      router.replace("/dashboard");
    } else if (status === "authenticated") {
      const timer = setTimeout(() => {
        void loadData();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [status, session, router, loadData]);

  const logFilterOptions = useMemo(() => {
    const userNames = Array.from(
      new Set(logs.map((l) => l.user?.name || "Sistem"))
    ).sort();
    const modules = Array.from(new Set(logs.map((l) => l.module))).sort();
    const actions = Array.from(new Set(logs.map((l) => l.action))).sort();
    return { userNames, modules, actions };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const tokens = logSearch
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return logs.filter((l) => {
      const userName = l.user?.name || "Sistem";
      if (logUserFilter && userName !== logUserFilter) return false;
      if (logModuleFilter && l.module !== logModuleFilter) return false;
      if (logActionFilter && l.action !== logActionFilter) return false;
      if (tokens.length > 0) {
        const hay = `${userName} ${l.user?.username ?? ""} ${l.module} ${l.action} ${l.details ?? ""} ${formatDateTimeID(l.createdAt)}`.toLowerCase();
        return tokens.every((t) => hay.includes(t));
      }
      return true;
    });
  }, [logs, logSearch, logUserFilter, logModuleFilter, logActionFilter]);

  if (status === "loading" || session?.user?.role !== "ADMIN") {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-[#737D75]">
        <ShieldAlert className="h-8 w-8 text-[#1B7A3D] mx-auto mb-2" />
        Memverifikasi hak akses Administrator...
      </div>
    );
  }

  const openCreateUser = () => {
    setEditingUserId(null);
    setNewUser({
      username: "",
      email: "",
      name: "",
      password: "",
      jabatan: "",
      roleName: "USER",
      wilayahId: wilayah[0]?.id ? String(wilayah[0].id) : "",
    });
    setUserModal(true);
  };

  const openEditUser = (u: UserRow) => {
    setEditingUserId(u.id);
    setNewUser({
      username: u.username,
      email: u.email,
      name: u.name,
      password: "",
      jabatan: u.jabatan || "",
      roleName: u.role.name,
      wilayahId: u.wilayah?.id ? String(u.wilayah.id) : "",
    });
    setUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      const payload = {
        ...newUser,
        wilayahId:
          newUser.roleName === "ADMIN"
            ? null
            : newUser.wilayahId
            ? Number(newUser.wilayahId)
            : null,
      };
      const url = editingUserId
        ? `/api/admin/users/${editingUserId}`
        : "/api/admin/users";
      const res = await fetch(url, {
        method: editingUserId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(
        editingUserId
          ? `Akun ${json.data.username} berhasil diperbarui.`
          : `Pengguna ${json.data.username} berhasil ditambahkan.`
      );
      setUserModal(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan pengguna.", "error");
    } finally {
      setSavingUser(false);
    }
  };

  const toggleUserActive = async (u: UserRow) => {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (res.ok) {
      showToast(`Status akun ${u.username} diperbarui.`);
      loadData();
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/import-excel", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setImportResult(json.data);
      showToast("Impor Master Data Excel selesai.");
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal impor Excel.", "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-82px)] sm:h-[calc(100dvh-90px)] overflow-hidden">
      <div className="shrink-0 -mx-2.5 sm:-mx-4 lg:-mx-5 px-2.5 sm:px-4 lg:px-5 pb-2.5 mb-3 bg-[#F6FAF6] border-b border-slate-200">
        <div className="mb-2.5">
          <h1 className="text-lg sm:text-xl font-bold text-[#26352A] truncate">Pengaturan Sistem (Admin)</h1>
          <p className="hidden md:block text-xs sm:text-sm text-[#737D75] truncate">
            Kelola akun pengguna, hak akses, master wilayah, impor Master Data Irigasi.xlsx, dan audit log.
          </p>
        </div>

        <div className="grid grid-rows-2 grid-flow-col auto-cols-max sm:flex sm:flex-wrap sm:items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: "users", label: "Manajemen Pengguna", icon: Users },
            { id: "wilayah", label: "Master Wilayah", icon: MapPin },
            { id: "excel", label: "Impor & Ekspor Master Excel", icon: FileSpreadsheet },
            { id: "pdf", label: "Kop & TTD PDF", icon: FileText },
            { id: "logs", label: "Audit Log Aktivitas", icon: History },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                title={item.label}
                className={`inline-flex items-center justify-start gap-1.5 rounded-md px-3 py-1.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  tab === item.id
                    ? "bg-[#1B7A3D] text-white shadow-xs"
                    : "bg-white border border-slate-200 text-[#737D75] hover:text-[#26352A] hover:bg-[#E8F5E9]/60"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {tab === "users" && (
        <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] shadow-2xs overflow-hidden">
          <div className="shrink-0 px-3.5 py-2.5 border-b border-[#E3EBE3] flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-sm font-bold text-[#26352A]">Daftar Pengguna</h2>
            <button
              type="button"
              onClick={openCreateUser}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Pengguna
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Nama &amp; Username</th>
                  <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Email</th>
                  <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Hak Akses &amp; Area</th>
                  <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Login Terakhir</th>
                  <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#26352A]">{u.name}</p>
                      <p className="text-[11px] text-[#737D75]">@{u.username}</p>
                    </td>
                    <td className="py-3 px-4">{u.email}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          u.role.name === "ADMIN"
                            ? "bg-[#E8F5E9] text-[#145E2E]"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {u.role.name}
                      </span>
                      <span className="ml-1.5 text-[11px] text-[#737D75]">
                        {u.role.name === "ADMIN" ? "Semua Area" : u.wilayah?.kode || "-"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {u.isActive ? "Aktif" : "Nonaktif"}
                    </td>
                    <td className="py-3 px-4 text-[#737D75]">
                      {formatDateTimeID(u.lastLoginAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E3EBE3] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#E8F5E9] mr-1.5 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "wilayah" && (
        <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] shadow-2xs overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Kode Wilayah</th>
                  <th className="py-2.5 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Nama Wilayah</th>
                  <th className="py-2.5 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Estate</th>
                  <th className="py-2.5 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Luas (Ha)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {wilayah.map((w) => (
                  <tr key={w.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-2.5 px-4 font-bold text-[#145E2E] whitespace-nowrap">{w.kode}</td>
                    <td className="py-2.5 px-4 font-semibold">{w.nama}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">{w.estate}</td>
                    <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap">{w.luasHa ? `${w.luasHa} Ha` : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "excel" && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-5 pr-0.5">
          <div className="w-full bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
            <h2 className="text-base font-bold text-[#26352A] mb-1">
              Impor & Ekspor Master Data Irigasi (.xlsx Bergrafik & Berumus)
            </h2>
            <p className="text-xs text-[#737D75] mb-4 leading-relaxed">
              Format ekspor dan impor mendukung penuh seluruh <strong>13 sheet Master Data Irigasi.xlsx</strong> lengkap dengan{" "}
              <strong>gambar grafik asli Excel (Bar Chart & Pie Chart)</strong> serta <strong>rumus otomatis</strong> pada sheet{" "}
              <code>Summary</code>, <code>Capability</code>, <code>Kesiapan</code>, <code>Inventarisasi</code>, <code>Help</code>,{" "}
              <code>EngineIrigasi</code>, <code>ChecklistEngine</code>, <code>IrigatorIrigasi</code>, <code>PipaIrigasi</code>,{" "}
              <code>KalibrasiTangki</code>, <code>KalibrasiEngine</code>, <code>ChecklistIrigator</code>, dan <code>DataPerbaikan</code>.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={downloadingTemplate}
                onClick={async () => {
                  setDownloadingTemplate(true);
                  try {
                    const res = await fetch("/api/admin/export-excel?template=1");
                    if (!res.ok) throw new Error("Gagal mengunduh template Excel.");
                    const blob = await res.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "Template_Master_Data_Irigasi_PG1.xlsx";
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast("Template Master Data Excel (.xlsx) berhasil diunduh.");
                  } catch (err: unknown) {
                    showToast(
                      err instanceof Error ? err.message : "Gagal mengunduh template Excel.",
                      "error"
                    );
                  } finally {
                    setDownloadingTemplate(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white hover:bg-[#F6FAF6] text-[#26352A] px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#1B7A3D] shrink-0" />
                <span>
                  {downloadingTemplate ? "Mengunduh Template..." : "Download Template Excel"}
                </span>
              </button>

              <label className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-3.5 py-2.5 text-xs font-semibold cursor-pointer">
                <Upload className="h-4 w-4 shrink-0" />
                <span>{importing ? "Memproses File Excel..." : "Pilih & Impor File Excel"}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleExcelUpload}
                  disabled={importing}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={exportingExcel}
                onClick={async () => {
                  setExportingExcel(true);
                  try {
                    const res = await fetch("/api/admin/export-excel");
                    if (!res.ok) throw new Error("Gagal mengekspor Excel.");
                    const blob = await res.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "Master_Data_Irigasi_PG1.xlsx";
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast("Master Data Excel lengkap dengan grafik & rumus berhasil diunduh.");
                  } catch (err: unknown) {
                    showToast(
                      err instanceof Error ? err.message : "Gagal mengekspor Excel.",
                      "error"
                    );
                  } finally {
                    setExportingExcel(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#1B7A3D] bg-[#E8F5E9] hover:bg-[#1B7A3D] text-[#145E2E] hover:text-white px-3.5 py-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>
                  {exportingExcel
                    ? "Menyiapkan Workbook..."
                    : "Ekspor Excel (Grafik & Rumus)"}
                </span>
              </button>
            </div>

            {importResult && (
              <div className="mt-5 rounded-xl bg-[#E8F5E9] border border-[#1B7A3D]/25 p-4 text-xs space-y-1.5">
                <p className="font-bold text-[#145E2E]">Hasil Impor Master Data (.xlsx):</p>
                <p>
                  <strong>Sheet terdeteksi ({importResult.sheetsFound.length}):</strong>{" "}
                  {importResult.sheetsFound.join(", ")}
                </p>
                {typeof importResult.chartsDetected === "number" && (
                  <p>
                    <strong>Grafik Excel terdeteksi:</strong> {importResult.chartsDetected} grafik
                    {importResult.visualSheetsFound?.length
                      ? ` pada sheet (${importResult.visualSheetsFound.join(", ")})`
                      : ""}
                  </p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  <p>Engine: <strong>{importResult.engineImported}</strong> unit</p>
                  <p>Irrigator: <strong>{importResult.irrigatorImported}</strong> unit</p>
                  <p>Pipa: <strong>{importResult.pipaImported}</strong> baris</p>
                  <p>Kalibrasi Tangki: <strong>{importResult.kalibrasiTangkiImported ?? 0}</strong></p>
                  <p>Kalibrasi Engine: <strong>{importResult.kalibrasiEngineImported ?? 0}</strong></p>
                  <p>Data Perbaikan: <strong>{importResult.perbaikanImported ?? 0}</strong></p>
                </div>
                {importResult.errors.length > 0 && (
                  <div className="mt-2 text-red-700">
                    <p className="font-semibold">Catatan Error:</p>
                    {importResult.errors.map((e, idx) => (
                      <p key={idx}>- {e}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {excelPreview && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-5xl">
              <div className="flex items-center gap-2 mb-1">
                <BarChart3 className="h-4 w-4 text-[#1B7A3D]" />
                <h3 className="text-sm font-bold text-[#26352A]">
                  Pratinjau Grafik Sheet Summary (Sinkron dengan File Impor & Ekspor Excel)
                </h3>
              </div>
              <p className="text-xs text-[#737D75] mb-4">
                Grafik di bawah ini merepresentasikan grafik pada sheet <code>Summary</code>, <code>Capability</code>, dan <code>Kesiapan</code> yang otomatis terpasang di dalam file Excel hasil ekspor maupun pembaruan impor.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
                  <div className="bg-[#145E2E] text-white px-3.5 py-2 text-xs font-bold">
                    Summary Engine PG1
                  </div>
                  <div className="p-3 h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={excelPreview.kesiapanEngine} barCategoryGap="30%">
                        <CartesianGrid vertical={false} stroke="#DCE6DD" />
                        <XAxis dataKey="area" tick={{ fontSize: 11, fontWeight: 600 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="Ready" stackId="s" fill="#1B7A3D" maxBarSize={52} />
                        <Bar dataKey="Perbaikan" stackId="s" fill="#FACC15" maxBarSize={52} />
                        <Bar dataKey="Dipinjam" stackId="s" fill="#F59E0B" maxBarSize={52} />
                        <Bar dataKey="FADA" stackId="s" fill="#DC2626" maxBarSize={52} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
                  <div className="bg-[#145E2E] text-white px-3.5 py-2 text-xs font-bold">
                    Summary Irrigator PG1
                  </div>
                  <div className="p-3 h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={excelPreview.kesiapanIrrigator} barCategoryGap="30%">
                        <CartesianGrid vertical={false} stroke="#DCE6DD" />
                        <XAxis dataKey="area" tick={{ fontSize: 11, fontWeight: 600 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="Ready" stackId="s" fill="#1B7A3D" maxBarSize={52} />
                        <Bar dataKey="Perbaikan" stackId="s" fill="#FACC15" maxBarSize={52} />
                        <Bar dataKey="Dipinjam" stackId="s" fill="#F59E0B" maxBarSize={52} />
                        <Bar dataKey="FADA" stackId="s" fill="#DC2626" maxBarSize={52} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E3EBE3] p-4">
                  <p className="text-xs font-bold text-[#26352A] mb-2">Capability Engine (Grade)</p>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={excelPreview.engineCapability}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={36}
                          outerRadius={60}
                          stroke="#CBD5E1"
                          strokeWidth={1}
                          label={{ fill: "#26352A", fontSize: 11, fontWeight: 700 }}
                        >
                          {excelPreview.engineCapability.map((_, i) => (
                            <Cell key={i} fill={["#0070C0", "#00B050", "#FFFF00", "#FF0000"][i % 4]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E3EBE3] p-4">
                  <p className="text-xs font-bold text-[#26352A] mb-2">Capability Irrigator (Grade)</p>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={excelPreview.irrigatorCapability}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={36}
                          outerRadius={60}
                          stroke="#CBD5E1"
                          strokeWidth={1}
                          label={{ fill: "#26352A", fontSize: 11, fontWeight: 700 }}
                        >
                          {excelPreview.irrigatorCapability.map((_, i) => (
                            <Cell key={i} fill={["#0070C0", "#00B050", "#FFFF00", "#FF0000"][i % 4]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "pdf" && (
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
        <div className="w-full bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <h2 className="text-base font-bold text-[#26352A] mb-1">
            Pengaturan Kotak Dokumen & Tanda Tangan PDF
          </h2>
          <p className="text-xs text-[#737D75] mb-5">
            Atur isi kotak kanan atas pada kop laporan PDF dan penandatangan di bagian bawah laporan. Kosongkan Tanggal atau Periode jika ingin otomatis mengikuti tanggal saat cetak.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingPdf(true);
              try {
                const res = await fetch("/api/admin/pdf-settings", {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(pdfSettings),
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.error || "Gagal menyimpan pengaturan PDF.");
                setPdfSettings(json.data);
                showToast("Pengaturan Kop & TTD PDF disimpan.");
              } catch (err: unknown) {
                showToast(
                  err instanceof Error ? err.message : "Gagal menyimpan pengaturan PDF.",
                  "error"
                );
              } finally {
                setSavingPdf(false);
              }
            }}
            className="space-y-5 text-xs"
          >
            <div className="rounded-lg border border-[#E3EBE3] bg-[#F6FAF6] p-4 space-y-3">
              <p className="font-bold text-[#145E2E]">Kotak Info Dokumen (Kanan Atas)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">No Doc.</label>
                  <input
                    value={pdfSettings.docNo}
                    onChange={(e) => setPdfSettings({ ...pdfSettings, docNo: e.target.value })}
                    placeholder="Kosongkan jika tidak ditampilkan"
                    className="w-full rounded-lg border border-[#E3EBE3] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Rev.</label>
                  <input
                    value={pdfSettings.rev}
                    onChange={(e) => setPdfSettings({ ...pdfSettings, rev: e.target.value })}
                    placeholder="0"
                    className="w-full rounded-lg border border-[#E3EBE3] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tanggal</label>
                  <input
                    value={pdfSettings.tanggal}
                    onChange={(e) => setPdfSettings({ ...pdfSettings, tanggal: e.target.value })}
                    placeholder="Otomatis tanggal hari ini jika kosong"
                    className="w-full rounded-lg border border-[#E3EBE3] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Periode</label>
                  <input
                    value={pdfSettings.periode}
                    onChange={(e) => setPdfSettings({ ...pdfSettings, periode: e.target.value })}
                    placeholder="Otomatis Upd. Bulan Tahun jika kosong"
                    className="w-full rounded-lg border border-[#E3EBE3] bg-white px-3 py-2"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#E3EBE3] p-4 space-y-2.5">
                <p className="font-bold text-[#145E2E]">TTD Kiri (Diperiksa)</p>
                <div>
                  <label className="block font-semibold mb-1">Keterangan</label>
                  <input
                    value={pdfSettings.diperiksaLabel}
                    onChange={(e) =>
                      setPdfSettings({ ...pdfSettings, diperiksaLabel: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jabatan</label>
                  <input
                    value={pdfSettings.diperiksaJabatan}
                    onChange={(e) =>
                      setPdfSettings({ ...pdfSettings, diperiksaJabatan: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nama Pejabat</label>
                  <input
                    value={pdfSettings.diperiksaNama}
                    onChange={(e) =>
                      setPdfSettings({ ...pdfSettings, diperiksaNama: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-[#E3EBE3] p-4 space-y-2.5">
                <p className="font-bold text-[#145E2E]">TTD Kanan (Menyetujui)</p>
                <div>
                  <label className="block font-semibold mb-1">Keterangan</label>
                  <input
                    value={pdfSettings.menyetujuiLabel}
                    onChange={(e) =>
                      setPdfSettings({ ...pdfSettings, menyetujuiLabel: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jabatan</label>
                  <input
                    value={pdfSettings.menyetujuiJabatan}
                    onChange={(e) =>
                      setPdfSettings({ ...pdfSettings, menyetujuiJabatan: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nama Pejabat</label>
                  <input
                    value={pdfSettings.menyetujuiNama}
                    onChange={(e) =>
                      setPdfSettings({ ...pdfSettings, menyetujuiNama: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingPdf ? "Menyimpan..." : "Simpan Pengaturan PDF"}
              </button>
            </div>
          </form>
        </div>
        </div>
      )}

      {tab === "logs" && (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          {/* Pencarian Mendekati & Filter Pendukung Log Aktivitas */}
          <div className="shrink-0 bg-white rounded-xl border border-[#E3EBE3] p-2.5 sm:p-3 grid grid-cols-2 lg:grid-cols-12 gap-2">
            <div className="relative col-span-2 lg:col-span-5">
              <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Cari aktivitas mendekati (cth: kijung login, tangki, pipa)..."
                className="w-full rounded-lg border border-[#E3EBE3] pl-8 sm:pl-9 pr-2.5 py-1.5 sm:py-2 text-xs focus:outline-none focus:border-[#1B7A3D]"
              />
            </div>

            <select
              value={logUserFilter}
              onChange={(e) => setLogUserFilter(e.target.value)}
              className="lg:col-span-3 w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 sm:py-2 text-xs bg-white"
            >
              <option value="">Semua Pengguna</option>
              {logFilterOptions.userNames.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>

            <select
              value={logModuleFilter}
              onChange={(e) => setLogModuleFilter(e.target.value)}
              className="lg:col-span-2 w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 sm:py-2 text-xs bg-white"
            >
              <option value="">Semua Modul</option>
              {logFilterOptions.modules.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={logActionFilter}
              onChange={(e) => setLogActionFilter(e.target.value)}
              className="col-span-2 lg:col-span-2 w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 sm:py-2 text-xs bg-white"
            >
              <option value="">Semua Aksi</option>
              {logFilterOptions.actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] shadow-2xs overflow-hidden">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Waktu</th>
                    <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Pengguna</th>
                    <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Modul</th>
                    <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Aksi</th>
                    <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#737D75]">
                        Tidak ada log aktivitas yang cocok dengan pencarian/filter.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((l) => (
                      <tr key={l.id} className="hover:bg-[#F6FAF6]">
                        <td className="py-2.5 px-3 whitespace-nowrap text-[#737D75]">
                          {formatDateTimeID(l.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 font-medium whitespace-nowrap">{l.user?.name || "Sistem"}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{l.module}</td>
                        <td className="py-2.5 px-3 font-semibold text-center text-[#145E2E] whitespace-nowrap">{l.action}</td>
                        <td className="py-2.5 px-3 text-[#737D75]">{l.details || "-"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="shrink-0 px-3.5 py-2 border-t border-[#E3EBE3] bg-[#FAFDFB] text-[11px] text-[#737D75] flex flex-wrap items-center justify-between gap-2">
              <span>
                Menampilkan <strong className="text-[#26352A]">{filteredLogs.length}</strong> dari{" "}
                <strong className="text-[#26352A]">{logs.length}</strong> aktivitas
              </span>
              {(logSearch || logUserFilter || logModuleFilter || logActionFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setLogSearch("");
                    setLogUserFilter("");
                    setLogModuleFilter("");
                    setLogActionFilter("");
                  }}
                  className="font-semibold text-[#1B7A3D] hover:underline cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      </div>

      {userModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                {editingUserId ? "Edit Akun Pengguna" : "Tambah Pengguna Baru"}
              </h2>
              <button type="button" onClick={() => setUserModal(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nama Lengkap *</label>
                <input
                  required
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Username *</label>
                  <input
                    required
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Hak Akses (Role) *</label>
                  <select
                    value={newUser.roleName}
                    onChange={(e) =>
                      setNewUser({
                        ...newUser,
                        roleName: e.target.value as "ADMIN" | "USER",
                      })
                    }
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    <option value="USER">USER (Per Area)</option>
                    <option value="ADMIN">ADMIN (Master Semua Area)</option>
                  </select>
                </div>
              </div>
              {newUser.roleName === "USER" && (
                <div>
                  <label className="block font-semibold mb-1">Area Tanggung Jawab *</label>
                  <select
                    required
                    value={newUser.wilayahId}
                    onChange={(e) => setNewUser({ ...newUser, wilayahId: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    <option value="">-- Pilih Area --</option>
                    {wilayah.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.kode} - {w.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {editingUserId
                    ? "Kata Sandi Baru (Opsional)"
                    : "Kata Sandi *"}
                </label>
                <input
                  type="password"
                  required={!editingUserId}
                  minLength={6}
                  placeholder={
                    editingUserId
                      ? "Kosongkan jika tidak ingin mengganti kata sandi"
                      : "Minimal 6 karakter"
                  }
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Jabatan</label>
                <input
                  value={newUser.jabatan}
                  onChange={(e) => setNewUser({ ...newUser, jabatan: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUserModal(false)}
                  className="rounded-lg border border-[#E3EBE3] px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingUser ? "Menyimpan..." : editingUserId ? "Simpan Perubahan" : "Simpan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
