"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import {
  Plus,
  Search,
  Download,
  Printer,
  Trash2,
  Upload,
  X,
  ClipboardCheck,
  Gauge,
  Droplet,
  CheckCircle2,
  XCircle,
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
  LabelList,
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
  wilayahId: number;
}

interface IrrigatorOpt {
  id: number;
  kodeUnit: string;
  namaUnit: string;
  wilayahId: number;
}

interface SumberAirRow {
  id: number;
  kode: string;
  nama: string;
  jenis: string;
  wilayahId: number;
  wilayah: Wilayah;
  kapasitasM3: string | number | null;
  kondisi: string;
  ketersediaanAir: string;
  kondisiSaluran: string;
}

interface InspeksiRow {
  id: number;
  nomorInspeksi: string;
  tanggal: string;
  kategori: "Engine" | "Irrigator" | "Sumber Air";
  wilayah: Wilayah;
  engine: { kodeUnit: string; merek: string } | null;
  irrigator: { kodeUnit: string; namaUnit: string } | null;
  sumberAir: { kode: string; nama: string } | null;
  inspectorName: string;
  hasilKeseluruhan: string;
  catatanKerusakan: string | null;
  rekomendasi: string | null;
  fotoUrl: string | null;
  jadwalBerikutnya: string | null;
  approvalStatus?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  details: Array<{
    id: number;
    itemPeriksa: string;
    status: string;
    nilaiUkur: string | null;
  }>;
}

interface KalibrasiRow {
  id: number;
  nomorKalibrasi: string;
  tanggal: string;
  kategoriUnit: string;
  engine: { kodeUnit: string; merek: string } | null;
  irrigator: { kodeUnit: string; namaUnit: string } | null;
  parameterUkur: string;
  nilaiStandar: string;
  nilaiTerukur: string;
  status: string;
  petugas: string;
}

const DEFAULT_CHECKLISTS: Record<"Engine" | "Irrigator" | "Sumber Air", string[]> = {
  Engine: [
    "Accu",
    "Kabel Accu",
    "Kunci Kontak Baterai",
    "Kunci Kontak Starter",
    "Amper Meter",
    "Hour Meter",
    "Oil Pressure Meter",
    "RPM Meter",
    "Water Temperature Meter",
    "Dinamo Start",
    "Dinamo Charge",
    "V-Belt Alternator",
    "Kabel Instalasi",
    "Air Cleaner",
    "Coupling Assy",
    "Feed Pump",
    "Injeksi Pump",
    "Knalpot",
    "Oil Cooler",
    "Perpak Cylinder Head",
    "Perpak Oil Pan",
    "Chassis",
    "Ban",
    "Turbo Charger",
    "Tutup Oli",
    "Water Pump",
    "Joint Couple",
    "Pengukuran Volume Solar",
    "Pintu",
    "Tanki Solar",
    "Hose Radiator Atas",
    "Hose Radiator Bawah",
    "Kipas Radiator",
    "Tutup Radiator",
    "V-Belt Radiator",
    "Radiator",
    "Selang Nozel",
    "Stik Oli",
    "Filter Solar",
  ],
  Irrigator: [
    "Turbin",
    "Bandul Pada Troli",
    "Fleksibel Hose 3\"",
    "V-Belt Turbin",
    "Roda Trolley Gun",
    "Stoper/Putaran Gun",
    "Bearing Hose Drum",
    "Gandengan/Draw Bar",
    "Hose Drum",
    "Jack/Kaki Belakang",
    "Pressure Gauge",
    "Seal Hose Drum",
    "Hydrolik",
    "As Turbin",
    "Bearing Molen",
    "Gear Box/Transmisi",
    "Jack/Kaki Depan",
    "Mekanik Seal",
    "Pengatur Kecepatan (Gas)",
    "Pulley Turbin",
    "Rantai Besar",
    "Rantai Kecil",
    "Sproket Wheel",
    "Assembly Bearing",
    "Nozle Gun",
    "Ban Irrigator",
    "Fleksibel Hose 5\"",
    "PE",
    "Helically",
  ],
  "Sumber Air": [
    "Kondisi Fisik Sumber Air",
    "Ketersediaan & Debit Air",
    "Kondisi Saluran Intake",
  ],
};

const PIE_COLORS = ["#1B7A3D", "#EAB308", "#EF4444"];

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E3EBE3",
  borderRadius: "12px",
  boxShadow: "0 8px 24px rgba(38, 53, 42, 0.08)",
  fontSize: "12px",
  color: "#26352A",
};

export default function InspeksiIrigasiPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<"inspeksi" | "kalibrasi" | "sumber-air">("inspeksi");
  const [inspeksiList, setInspeksiList] = useState<InspeksiRow[]>([]);
  const [kalibrasiList, setKalibrasiList] = useState<KalibrasiRow[]>([]);
  const [sumberAirList, setSumberAirList] = useState<SumberAirRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [engines, setEngines] = useState<EngineOpt[]>([]);
  const [irrigators, setIrrigators] = useState<IrrigatorOpt[]>([]);
  const [charts, setCharts] = useState<{
    byKategori: Array<{ name: string; value: number }>;
    byHasil: Array<{ name: string; value: number }>;
  }>({ byKategori: [], byHasil: [] });

  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState("");
  const [loading, setLoading] = useState(true);

  const [inspeksiModal, setInspeksiModal] = useState(false);
  const [kalibrasiModal, setKalibrasiModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [formInspeksi, setFormInspeksi] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    kategori: "Engine" as "Engine" | "Irrigator" | "Sumber Air",
    wilayahId: "",
    unitId: "",
    hasilKeseluruhan: "Layak" as "Layak" | "Perlu Perhatian" | "Tidak Layak",
    catatanKerusakan: "",
    rekomendasi: "",
    fotoUrl: "",
    jadwalBerikutnya: "",
    details: DEFAULT_CHECKLISTS.Engine.map((item) => ({
      itemPeriksa: item,
      status: "Baik" as "Baik" | "Perlu Perhatian" | "Rusak",
      nilaiUkur: "",
    })),
  });

  const [formKalibrasi, setFormKalibrasi] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    kategoriUnit: "Irrigator" as "Engine" | "Irrigator",
    unitId: "",
    parameterUkur: "Tekanan Operasional (Bar)",
    nilaiStandar: "4.5 Bar",
    nilaiTerukur: "",
    status: "Lulus" as "Lulus" | "Perlu Penyesuaian",
    petugas: session?.user?.name || "",
    catatan: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        ...(search ? { search } : {}),
        ...(filterKategori ? { kategori: filterKategori } : {}),
      });
      const [iRes, kRes, sRes] = await Promise.all([
        fetch(`/api/inspeksi?${qs}`),
        fetch("/api/kalibrasi"),
        fetch("/api/sumber-air"),
      ]);
      const [iJson, kJson, sJson] = await Promise.all([
        iRes.json(),
        kRes.json(),
        sRes.json(),
      ]);
      setInspeksiList(iJson.data ?? []);
      setCharts(iJson.charts ?? { byKategori: [], byHasil: [] });
      setKalibrasiList(kJson.data ?? []);
      setSumberAirList(sJson.data ?? []);
    } catch {
      showToast("Gagal memuat data inspeksi.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, filterKategori, showToast]);

  useEffect(() => {
    Promise.all([
      fetch("/api/wilayah").then((r) => r.json()),
      fetch("/api/inventarisasi/engine?limit=100").then((r) => r.json()),
      fetch("/api/inventarisasi/irrigator?limit=100").then((r) => r.json()),
    ]).then(([w, e, i]) => {
      setWilayahList(w.data ?? []);
      setEngines(e.data ?? []);
      setIrrigators(i.data ?? []);
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  const handleKategoriChange = (kat: "Engine" | "Irrigator" | "Sumber Air") => {
    setFormInspeksi((prev) => ({
      ...prev,
      kategori: kat,
      unitId: "",
      details: DEFAULT_CHECKLISTS[kat].map((item) => ({
        itemPeriksa: item,
        status: "Baik",
        nilaiUkur: "",
      })),
    }));
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setFormInspeksi((prev) => ({ ...prev, fotoUrl: json.url }));
      showToast("Foto dokumentasi diunggah.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal unggah foto.", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveInspeksi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        tanggal: formInspeksi.tanggal,
        kategori: formInspeksi.kategori,
        wilayahId: Number(formInspeksi.wilayahId),
        engineId: formInspeksi.kategori === "Engine" && formInspeksi.unitId ? Number(formInspeksi.unitId) : null,
        irrigatorId: formInspeksi.kategori === "Irrigator" && formInspeksi.unitId ? Number(formInspeksi.unitId) : null,
        sumberAirId: formInspeksi.kategori === "Sumber Air" && formInspeksi.unitId ? Number(formInspeksi.unitId) : null,
        hasilKeseluruhan: formInspeksi.hasilKeseluruhan,
        catatanKerusakan: formInspeksi.catatanKerusakan || null,
        rekomendasi: formInspeksi.rekomendasi || null,
        fotoUrl: formInspeksi.fotoUrl || null,
        jadwalBerikutnya: formInspeksi.jadwalBerikutnya || null,
        details: formInspeksi.details,
      };
      const res = await fetch("/api/inspeksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(`Inspeksi ${json.data.nomorInspeksi} berhasil disimpan.`);
      setInspeksiModal(false);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan inspeksi.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveKalibrasi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/kalibrasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formKalibrasi,
          engineId: formKalibrasi.kategoriUnit === "Engine" && formKalibrasi.unitId ? Number(formKalibrasi.unitId) : null,
          irrigatorId: formKalibrasi.kategoriUnit === "Irrigator" && formKalibrasi.unitId ? Number(formKalibrasi.unitId) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast("Data kalibrasi disimpan.");
      setKalibrasiModal(false);
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan kalibrasi.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInspeksi = async (row: InspeksiRow) => {
    if (!confirm(`Hapus laporan inspeksi ${row.nomorInspeksi}?`)) return;
    const res = await fetch(`/api/inspeksi/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Data inspeksi dihapus.");
      loadAll();
    } else {
      showToast("Gagal menghapus inspeksi.", "error");
    }
  };

  const handleApproval = async (row: InspeksiRow, approvalStatus: "Approved" | "Rejected") => {
    const label = approvalStatus === "Approved" ? "menyetujui" : "menolak";
    if (!confirm(`Yakin ingin ${label} inspeksi ${row.nomorInspeksi}?`)) return;
    try {
      const res = await fetch(`/api/inspeksi/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memproses approval.");
      showToast(
        approvalStatus === "Approved"
          ? `Inspeksi ${row.nomorInspeksi} disetujui.`
          : `Inspeksi ${row.nomorInspeksi} ditolak.`
      );
      loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal memproses approval.", "error");
    }
  };

  const printInspeksiPDF = (row: InspeksiRow) => {
    const unitLabel =
      row.engine?.kodeUnit || row.irrigator?.kodeUnit || row.sumberAir?.kode || "-";
    const approvalInfo = row.approvalStatus
      ? ` | Approval: ${row.approvalStatus}${row.approvedBy ? ` (${row.approvedBy})` : ""}`
      : "";
    exportToPDF({
      title: `Laporan Hasil Inspeksi ${row.kategori} (${row.nomorInspeksi})`,
      subtitle: `Tanggal: ${formatDateID(row.tanggal)} | Wilayah: ${row.wilayah.nama} | Objek: ${unitLabel} | Inspektor: ${row.inspectorName} | Hasil: ${row.hasilKeseluruhan}${approvalInfo}`,
      headers: ["Item Pemeriksaan", "Status", "Nilai Ukur"],
      rows: row.details.map((d) => [d.itemPeriksa, d.status, d.nilaiUkur || "-"]),
      fileName: `Inspeksi-${row.nomorInspeksi}`,
      orientation: "portrait",
    });
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Portal Inspeksi Irigasi</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Pemeriksaan kondisi Engine, Irrigator, Sumber Air, Kalibrasi Unit, serta pelaporan PDF.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                inspeksiList.map((r) => ({
                  "No. Inspeksi": r.nomorInspeksi,
                  Tanggal: formatDateID(r.tanggal),
                  Kategori: r.kategori,
                  Wilayah: r.wilayah.kode,
                  Inspektor: r.inspectorName,
                  Hasil: r.hasilKeseluruhan,
                  Approval: r.approvalStatus || "Pending",
                  "Disetujui Oleh": r.approvedBy || "-",
                  Catatan: r.catatanKerusakan || "-",
                })),
                "Inspeksi Irigasi",
                "laporan-inspeksi-pg1"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1B7A3D]" />
            Ekspor Excel
          </button>
          <button
            type="button"
            onClick={() => {
              if (!ensureAuthenticated()) return;
              setFormInspeksi((prev) => ({
                ...prev,
                wilayahId: wilayahList[0]?.id ? String(wilayahList[0].id) : "",
              }));
              setInspeksiModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Formulir Inspeksi Baru
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("inspeksi")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeTab === "inspeksi"
              ? "bg-[#1B7A3D] text-white"
              : "bg-white border border-slate-200 text-[#737D75]"
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          Riwayat & Hasil Inspeksi
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("kalibrasi")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeTab === "kalibrasi"
              ? "bg-[#1B7A3D] text-white"
              : "bg-white border border-slate-200 text-[#737D75]"
          }`}
        >
          <Gauge className="h-3.5 w-3.5" />
          Kalibrasi Unit
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("sumber-air")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeTab === "sumber-air"
              ? "bg-[#1B7A3D] text-white"
              : "bg-white border border-slate-200 text-[#737D75]"
          }`}
        >
          <Droplet className="h-3.5 w-3.5" />
          Data Sumber Air
        </button>
      </div>

      {activeTab === "inspeksi" && (
        <>
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-[#E3EBE3] p-4">
              <p className="text-xs font-semibold text-[#737D75]">Total Inspeksi</p>
              <p className="text-2xl font-bold text-[#26352A] mt-1">{inspeksiList.length}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EBE3] p-4">
              <p className="text-xs font-semibold text-[#737D75]">Status Layak</p>
              <p className="text-2xl font-bold text-[#1B7A3D] mt-1">
                {inspeksiList.filter((i) => i.hasilKeseluruhan === "Layak").length}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EBE3] p-4">
              <p className="text-xs font-semibold text-[#737D75]">Perlu Perhatian</p>
              <p className="text-2xl font-bold text-[#A16207] mt-1">
                {inspeksiList.filter((i) => i.hasilKeseluruhan === "Perlu Perhatian").length}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-[#E3EBE3] p-4">
              <p className="text-xs font-semibold text-[#737D75]">Tidak Layak</p>
              <p className="text-2xl font-bold text-red-600 mt-1">
                {inspeksiList.filter((i) => i.hasilKeseluruhan === "Tidak Layak").length}
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white rounded-2xl border border-[#E3EBE3] p-5 shadow-[0_2px_10px_rgba(38,53,42,0.03)]">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-[#26352A]">
                    Jumlah Inspeksi per Kategori
                  </h2>
                  <p className="text-[11px] text-[#737D75] mt-0.5">
                    Rekap pemeriksaan Engine, Irrigator & Sumber Air
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-[#E8F5E9] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E]">
                  {inspeksiList.length} Laporan
                </span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={charts.byKategori}
                    margin={{ top: 18, right: 12, left: -16, bottom: 4 }}
                  >
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E3EBE3" />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fontWeight: 600, fill: "#26352A" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#737D75" }}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      cursor={{ fill: "#F1F8F1", opacity: 0.6 }}
                    />
                    <Bar dataKey="value" name="Inspeksi" fill="#1B7A3D" radius={[8, 8, 0, 0]} maxBarSize={46}>
                      <LabelList dataKey="value" position="top" style={{ fontSize: 11, fontWeight: 700, fill: "#1B7A3D" }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E3EBE3] p-5 shadow-[0_2px_10px_rgba(38,53,42,0.03)]">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-[#26352A]">
                    Hasil Kelayakan Inspeksi
                  </h2>
                  <p className="text-[11px] text-[#737D75] mt-0.5">
                    Proporsi status kelayakan unit hasil pemeriksaan
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-[#E8F5E9] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E]">
                  {inspeksiList.length
                    ? Math.round(
                        (inspeksiList.filter((i) => i.hasilKeseluruhan === "Layak").length /
                          inspeksiList.length) *
                          100
                      )
                    : 0}
                  % Layak
                </span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.byHasil}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={3}
                      label
                    >
                      {charts.byHasil.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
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
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor inspeksi, inspektor, atau catatan..."
                className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
            >
              <option value="">Semua Kategori</option>
              <option value="Engine">Engine</option>
              <option value="Irrigator">Irrigator</option>
              <option value="Sumber Air">Sumber Air</option>
            </select>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-[#E3EBE3] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#E8F5E9] border-b border-[#E3EBE3] text-[#26352A]">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-12 text-center">No</th>
                    <th className="py-3 px-4 font-semibold">No. Inspeksi</th>
                    <th className="py-3 px-4 font-semibold">Tanggal</th>
                    <th className="py-3 px-4 font-semibold">Kategori & Objek</th>
                    <th className="py-3 px-4 font-semibold">Wilayah</th>
                    <th className="py-3 px-4 font-semibold">Inspektor</th>
                    <th className="py-3 px-4 font-semibold">Hasil</th>
                    <th className="py-3 px-4 font-semibold">Approval</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EBE3]">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-[#737D75]">
                        Memuat data inspeksi...
                      </td>
                    </tr>
                  ) : inspeksiList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-[#737D75]">
                        Belum ada data inspeksi.
                      </td>
                    </tr>
                  ) : (
                    inspeksiList.map((r, idx) => (
                      <tr key={r.id} className="hover:bg-[#F6FAF6]">
                        <td className="py-3 px-4 text-center text-[#737D75] font-medium">{idx + 1}</td>
                        <td className="py-3 px-4 font-bold text-[#145E2E]">
                          {r.nomorInspeksi}
                        </td>
                        <td className="py-3 px-4">{formatDateID(r.tanggal)}</td>
                        <td className="py-3 px-4">
                          <p className="font-semibold">{r.kategori}</p>
                          <p className="text-[11px] text-[#737D75]">
                            {r.engine?.kodeUnit ||
                              r.irrigator?.kodeUnit ||
                              r.sumberAir?.nama ||
                              "-"}
                          </p>
                        </td>
                        <td className="py-3 px-4">{r.wilayah?.kode}</td>
                        <td className="py-3 px-4">{r.inspectorName}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              r.hasilKeseluruhan === "Layak"
                                ? "bg-[#E8F5E9] text-[#145E2E]"
                                : r.hasilKeseluruhan === "Perlu Perhatian"
                                ? "bg-[#FFE477]/40 text-[#6E5300]"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {r.hasilKeseluruhan}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              r.approvalStatus === "Approved"
                                ? "bg-[#E8F5E9] text-[#145E2E]"
                                : r.approvalStatus === "Rejected"
                                ? "bg-red-100 text-red-700"
                                : "bg-[#FFE477]/40 text-[#6E5300]"
                            }`}
                          >
                            {r.approvalStatus || "Pending"}
                          </span>
                          {r.approvedBy && (
                            <p className="text-[10px] text-[#737D75] mt-0.5">
                              {r.approvedBy}
                              {r.approvedAt ? ` • ${formatDateID(r.approvedAt)}` : ""}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isAdmin && (!r.approvalStatus || r.approvalStatus === "Pending") && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApproval(r, "Approved")}
                                title="Setujui Inspeksi"
                                className="inline-flex items-center gap-1 rounded-md border border-[#1B7A3D]/30 bg-[#E8F5E9] px-2 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#1B7A3D] hover:text-white mr-1 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApproval(r, "Rejected")}
                                title="Tolak Inspeksi"
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-600 hover:text-white mr-1 cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Tolak
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => printInspeksiPDF(r)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#E8F5E9] mr-1 cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            PDF
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteInspeksi(r)}
                              className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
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
          </div>
        </>
      )}

      {activeTab === "kalibrasi" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#26352A]">Catatan Kalibrasi Unit</h2>
            <button
              type="button"
              onClick={() => {
                if (!ensureAuthenticated()) return;
                setKalibrasiModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A3D] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Kalibrasi
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F6FAF6] border-b border-slate-200 text-[#737D75]">
                <tr>
                  <th className="py-3 px-4 font-semibold">No. Kalibrasi</th>
                  <th className="py-3 px-4 font-semibold">Tanggal</th>
                  <th className="py-3 px-4 font-semibold">Unit</th>
                  <th className="py-3 px-4 font-semibold">Parameter</th>
                  <th className="py-3 px-4 font-semibold">Standar / Terukur</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kalibrasiList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#737D75]">
                      Belum ada catatan kalibrasi.
                    </td>
                  </tr>
                ) : (
                  kalibrasiList.map((k) => (
                    <tr key={k.id}>
                      <td className="py-3 px-4 font-bold text-[#145E2E]">{k.nomorKalibrasi}</td>
                      <td className="py-3 px-4">{formatDateID(k.tanggal)}</td>
                      <td className="py-3 px-4">
                        {k.engine?.kodeUnit || k.irrigator?.kodeUnit || k.kategoriUnit}
                      </td>
                      <td className="py-3 px-4">{k.parameterUkur}</td>
                      <td className="py-3 px-4">
                        {k.nilaiStandar} / <strong>{k.nilaiTerukur}</strong>
                      </td>
                      <td className="py-3 px-4">{k.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "sumber-air" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F6FAF6] border-b border-slate-200 text-[#737D75]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Kode</th>
                  <th className="py-3 px-4 font-semibold">Nama Sumber Air</th>
                  <th className="py-3 px-4 font-semibold">Jenis</th>
                  <th className="py-3 px-4 font-semibold">Wilayah</th>
                  <th className="py-3 px-4 font-semibold">Ketersediaan Air</th>
                  <th className="py-3 px-4 font-semibold">Kondisi Saluran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sumberAirList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-bold text-[#145E2E]">{s.kode}</td>
                    <td className="py-3 px-4 font-semibold">{s.nama}</td>
                    <td className="py-3 px-4">{s.jenis}</td>
                    <td className="py-3 px-4">{s.wilayah?.nama}</td>
                    <td className="py-3 px-4">{s.ketersediaanAir}</td>
                    <td className="py-3 px-4">{s.kondisiSaluran}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Formulir Inspeksi */}
      {inspeksiModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                Formulir Inspeksi Digital
              </h2>
              <button type="button" onClick={() => setInspeksiModal(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveInspeksi} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={formInspeksi.tanggal}
                    onChange={(e) =>
                      setFormInspeksi({ ...formInspeksi, tanggal: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kategori *</label>
                  <select
                    value={formInspeksi.kategori}
                    onChange={(e) =>
                      handleKategoriChange(
                        e.target.value as "Engine" | "Irrigator" | "Sumber Air"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Engine">Inspeksi Engine</option>
                    <option value="Irrigator">Inspeksi Irrigator</option>
                    <option value="Sumber Air">Inspeksi Sumber Air</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Wilayah *</label>
                  <select
                    required
                    value={formInspeksi.wilayahId}
                    onChange={(e) =>
                      setFormInspeksi({ ...formInspeksi, wilayahId: e.target.value })
                    }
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
                <label className="block font-semibold mb-1">
                  Objek {formInspeksi.kategori}
                </label>
                <select
                  value={formInspeksi.unitId}
                  onChange={(e) =>
                    setFormInspeksi({ ...formInspeksi, unitId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">-- Pilih {formInspeksi.kategori} --</option>
                  {formInspeksi.kategori === "Engine" &&
                    engines.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.kodeUnit} - {e.merek}
                      </option>
                    ))}
                  {formInspeksi.kategori === "Irrigator" &&
                    irrigators.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.kodeUnit} - {i.namaUnit}
                      </option>
                    ))}
                  {formInspeksi.kategori === "Sumber Air" &&
                    sumberAirList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.kode} - {s.nama}
                      </option>
                    ))}
                </select>
              </div>

              {/* Checklist */}
              <div className="rounded-lg bg-[#F6FAF6] border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <p className="font-bold text-[#26352A]">
                    Checklist Pemeriksaan ({formInspeksi.details.length} Item)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setFormInspeksi((prev) => ({
                        ...prev,
                        details: prev.details.map((item) => ({ ...item, status: "Baik" })),
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#1B7A3D]/30 bg-[#E8F5E9] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#1B7A3D] hover:text-white cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Set Semua Baik
                  </button>
                </div>
                {formInspeksi.details.map((d, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <span className="sm:col-span-5 font-medium">
                      <span className="text-[#737D75] mr-1">{idx + 1}.</span>
                      {d.itemPeriksa}
                    </span>
                    <select
                      value={d.status}
                      onChange={(e) => {
                        const next = [...formInspeksi.details];
                        next[idx].status = e.target.value as "Baik" | "Perlu Perhatian" | "Rusak";
                        setFormInspeksi({ ...formInspeksi, details: next });
                      }}
                      className="sm:col-span-3 rounded-md border border-slate-300 px-2 py-1.5 bg-white"
                    >
                      <option value="Baik">Baik</option>
                      <option value="Perlu Perhatian">Perlu Perhatian</option>
                      <option value="Rusak">Rusak</option>
                    </select>
                    <input
                      placeholder="Nilai ukur / catatan"
                      value={d.nilaiUkur}
                      onChange={(e) => {
                        const next = [...formInspeksi.details];
                        next[idx].nilaiUkur = e.target.value;
                        setFormInspeksi({ ...formInspeksi, details: next });
                      }}
                      className="sm:col-span-4 rounded-md border border-slate-300 px-2 py-1.5 bg-white"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Hasil Keseluruhan</label>
                  <select
                    value={formInspeksi.hasilKeseluruhan}
                    onChange={(e) =>
                      setFormInspeksi({
                        ...formInspeksi,
                        hasilKeseluruhan: e.target.value as "Layak" | "Perlu Perhatian" | "Tidak Layak",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Layak">Layak</option>
                    <option value="Perlu Perhatian">Perlu Perhatian</option>
                    <option value="Tidak Layak">Tidak Layak</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Foto Dokumentasi</label>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 cursor-pointer">
                    <Upload className="h-3.5 w-3.5 text-[#1B7A3D]" />
                    <span>{uploading ? "Mengunggah..." : "Unggah Foto"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadPhoto}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Catatan Kerusakan</label>
                  <textarea
                    rows={2}
                    value={formInspeksi.catatanKerusakan}
                    onChange={(e) =>
                      setFormInspeksi({ ...formInspeksi, catatanKerusakan: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Rekomendasi Perbaikan</label>
                  <textarea
                    rows={2}
                    value={formInspeksi.rekomendasi}
                    onChange={(e) =>
                      setFormInspeksi({ ...formInspeksi, rekomendasi: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setInspeksiModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Inspeksi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kalibrasi */}
      {kalibrasiModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">Tambah Data Kalibrasi</h2>
              <button type="button" onClick={() => setKalibrasiModal(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveKalibrasi} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={formKalibrasi.tanggal}
                    onChange={(e) =>
                      setFormKalibrasi({ ...formKalibrasi, tanggal: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kategori Unit *</label>
                  <select
                    value={formKalibrasi.kategoriUnit}
                    onChange={(e) =>
                      setFormKalibrasi({
                        ...formKalibrasi,
                        kategoriUnit: e.target.value as "Engine" | "Irrigator",
                        unitId: "",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Irrigator">Irrigator</option>
                    <option value="Engine">Engine</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Pilih Unit</label>
                <select
                  value={formKalibrasi.unitId}
                  onChange={(e) =>
                    setFormKalibrasi({ ...formKalibrasi, unitId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">-- Pilih Unit --</option>
                  {(formKalibrasi.kategoriUnit === "Engine" ? engines : irrigators).map(
                    (u) => (
                      <option key={u.id} value={u.id}>
                        {u.kodeUnit}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Parameter Ukur *</label>
                <input
                  required
                  value={formKalibrasi.parameterUkur}
                  onChange={(e) =>
                    setFormKalibrasi({ ...formKalibrasi, parameterUkur: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Nilai Standar *</label>
                  <input
                    required
                    value={formKalibrasi.nilaiStandar}
                    onChange={(e) =>
                      setFormKalibrasi({ ...formKalibrasi, nilaiStandar: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nilai Terukur *</label>
                  <input
                    required
                    value={formKalibrasi.nilaiTerukur}
                    onChange={(e) =>
                      setFormKalibrasi({ ...formKalibrasi, nilaiTerukur: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select
                    value={formKalibrasi.status}
                    onChange={(e) =>
                      setFormKalibrasi({
                        ...formKalibrasi,
                        status: e.target.value as "Lulus" | "Perlu Penyesuaian",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Lulus">Lulus</option>
                    <option value="Perlu Penyesuaian">Perlu Penyesuaian</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Petugas *</label>
                  <input
                    required
                    value={formKalibrasi.petugas}
                    onChange={(e) =>
                      setFormKalibrasi({ ...formKalibrasi, petugas: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setKalibrasiModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
