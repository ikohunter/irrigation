"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Search, Download, Pencil, X } from "lucide-react";
import { InventarisasiStickyHeader } from "@/components/inventarisasi/InventarisasiTabs";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel } from "@/lib/export-utils";
import { formatDateID } from "@/lib/utils";

interface Wilayah {
  id: number;
  kode: string;
}

interface TangkiRow {
  engineId: number;
  tipe: string;
  kodeUnit: string;
  wilayahId: number;
  area: string;
  sumberAir: string;
  panjangTangki: number | null;
  lebarTangki: number | null;
  tinggiTangki: number | null;
  totalVolume: number | null;
  tanggalUpdate: string | null;
  username: string | null;
}

export default function KalibrasiTangkiPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";
  const userWilayahId = session?.user?.wilayahId ?? null;
  const isAreaUser = session?.user?.role === "USER" && Boolean(userWilayahId);
  const canEditRow = (rowWilayahId: number) =>
    !session?.user || isAdmin || userWilayahId === rowWilayahId;

  const [rows, setRows] = useState<TangkiRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [search, setSearch] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<TangkiRow | null>(null);
  const [panjang, setPanjang] = useState("");
  const [lebar, setLebar] = useState("");
  const [tinggi, setTinggi] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        ...(search ? { search } : {}),
        ...(isAreaUser && userWilayahId
          ? { wilayahId: String(userWilayahId) }
          : filterWilayah
          ? { wilayahId: filterWilayah }
          : {}),
      });
      const res = await fetch(`/api/inventarisasi/kalibrasi-tangki?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
    } catch {
      showToast("Gagal memuat data kalibrasi tangki.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, filterWilayah, isAreaUser, userWilayahId, showToast]);

  useEffect(() => {
    fetch("/api/wilayah").then((r) => r.json()).then((j) => setWilayahList(j.data ?? []));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openEdit = (r: TangkiRow) => {
    if (!ensureAuthenticated()) return;
    setEditing(r);
    setPanjang(r.panjangTangki ? String(r.panjangTangki) : "");
    setLebar(r.lebarTangki ? String(r.lebarTangki) : "");
    setTinggi(r.tinggiTangki ? String(r.tinggiTangki) : "");
  };

  const previewTotal =
    Number(panjang) > 0 && Number(lebar) > 0 && Number(tinggi) > 0
      ? Number(panjang) * Number(lebar) * Number(tinggi)
      : 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/inventarisasi/kalibrasi-tangki", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engineId: editing.engineId,
          panjangTangki: Number(panjang),
          lebarTangki: Number(lebar),
          tinggiTangki: Number(tinggi),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(`Kalibrasi tangki ${editing.kodeUnit} tersimpan & disinkronkan ke Engine.`);
      setEditing(null);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-82px)] sm:h-[calc(100dvh-90px)] overflow-hidden">
      <InventarisasiStickyHeader
        title="Kalibrasi Tangki Engine"
        subtitle="Perhitungan otomatis kapasitas tangki (Panjang × Lebar × Tinggi) dan sinkronisasi ke Engine Irigasi."
        actions={
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                rows.map((r) => ({
                  "Tipe Engine": r.tipe,
                  "Kode Unit": r.kodeUnit,
                  Area: r.area,
                  "Sumber Air": r.sumberAir,
                  "Panjang Tangki": r.panjangTangki ?? "-",
                  "Lebar Tangki": r.lebarTangki ?? "-",
                  "Tinggi Tangki": r.tinggiTangki ?? "-",
                  Total: r.totalVolume ?? "-",
                  "Tanggal Update": formatDateID(r.tanggalUpdate),
                  Username: r.username || "-",
                })),
                "KalibrasiTangki",
                "kalibrasi-tangki-pg1"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E3EBE3] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1B7A3D]" />
            Ekspor Excel
          </button>
        }
      />

      <div className="shrink-0 bg-white rounded-xl border border-[#E3EBE3] p-2.5 sm:p-3 mb-3 flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode / tipe..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-8 sm:pl-9 pr-2.5 py-1.5 sm:py-2 text-xs"
          />
        </div>
        <select
          value={isAreaUser ? String(userWilayahId) : filterWilayah}
          disabled={isAreaUser}
          onChange={(e) => setFilterWilayah(e.target.value)}
          className="shrink-0 rounded-lg border border-[#E3EBE3] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs bg-white disabled:bg-[#F6FAF6] disabled:text-[#26352A] disabled:font-semibold"
        >
          {!isAreaUser && <option value="">Semua Area</option>}
          {wilayahList
            .filter((w) => !isAreaUser || w.id === userWilayahId)
            .map((w) => (
              <option key={w.id} value={w.id}>
                {w.kode}
              </option>
            ))}
        </select>
      </div>

      <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-2.5 font-semibold w-11 text-center whitespace-nowrap border border-[#2B7A46]">No</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tipe Engine</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Kode Unit</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Area</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Sumber Air</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Panjang</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Lebar</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Tinggi</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Total Volume</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tgl Update</th>
                <th className="py-2.5 px-2.5 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Username</th>
                <th className="py-2.5 px-2.5 text-center font-semibold whitespace-nowrap border border-[#2B7A46]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-[#737D75]">
                    Memuat data kalibrasi tangki...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-[#737D75]">
                    Tidak ada data ditemukan.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.engineId} className="hover:bg-[#F6FAF6]">
                    <td className="py-2.5 px-3 text-center text-[#737D75] font-medium">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{r.tipe}</td>
                    <td className="py-2.5 px-3 font-bold text-[#145E2E]">{r.kodeUnit}</td>
                    <td className="py-2.5 px-3">{r.area}</td>
                    <td className="py-2.5 px-3">{r.sumberAir}</td>
                    <td className="py-2.5 px-3 text-right">{r.panjangTangki ?? "-"}</td>
                    <td className="py-2.5 px-3 text-right">{r.lebarTangki ?? "-"}</td>
                    <td className="py-2.5 px-3 text-right">{r.tinggiTangki ?? "-"}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#1B7A3D]">
                      {r.totalVolume ? r.totalVolume.toLocaleString("id-ID") : "-"}
                    </td>
                    <td className="py-2.5 px-3 text-[#737D75]">
                      {formatDateID(r.tanggalUpdate)}
                    </td>
                    <td className="py-2.5 px-3 text-[#737D75]">{r.username || "-"}</td>
                    <td className="py-2.5 px-3 text-right">
                      {canEditRow(r.wilayahId) && (
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E3EBE3] px-2 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#E8F5E9] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          Kalibrasi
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

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                Kalibrasi Tangki: {editing.kodeUnit}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Panjang (cm) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={panjang}
                    onChange={(e) => setPanjang(e.target.value)}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Lebar (cm) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={lebar}
                    onChange={(e) => setLebar(e.target.value)}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tinggi (cm) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={tinggi}
                    onChange={(e) => setTinggi(e.target.value)}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#E8F5E9] border border-[#1F8543]/25 p-3.5 flex items-center justify-between">
                <span className="font-semibold text-[#145E2E]">
                  Hasil Hitung Otomatis (P &times; L &times; T):
                </span>
                <span className="text-base font-bold text-[#1B7A3D]">
                  {previewTotal > 0 ? previewTotal.toLocaleString("id-ID") : "-"}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3EBE3]">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-[#E3EBE3] px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Kalibrasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
