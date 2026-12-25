"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Download, FileText, X } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToExcel, exportToPDF } from "@/lib/export-utils";
import { formatDateID } from "@/lib/utils";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface PipaOption {
  id: number;
  kodePipa: string;
  jenisPipa: string;
  diameter: string;
  stok: number;
  good: number;
  average: number;
  poor: number;
  reject: number;
  satuan: string;
  wilayahId: number;
  wilayah: Wilayah;
}

interface MovingRow {
  id: number;
  nomorReferensi: string;
  tanggal: string;
  wilayahAsal: Wilayah;
  wilayahTujuan: Wilayah;
  penanggungJawab: string;
  status: string;
  details: Array<{
    id: number;
    jumlah: number;
    kondisiPipa: string;
    pipa: { kodePipa: string; jenisPipa: string; diameter: string };
  }>;
}

export function MovingPipaPanel({ onTransferred }: { onTransferred?: () => void }) {
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const [rows, setRows] = useState<MovingRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [pipaList, setPipaList] = useState<PipaOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    pipaId: "",
    wilayahAsalId: "",
    wilayahTujuanId: "",
    jumlah: "1",
    kondisiPipa: "Good",
    penanggungJawab: "",
    keterangan: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, pRes] = await Promise.all([
        fetch("/api/inventarisasi/moving-pipa"),
        fetch("/api/inventarisasi/pipa?limit=200"),
      ]);
      const mJson = await mRes.json();
      const pJson = await pRes.json();
      setRows(mJson.data ?? []);
      setPipaList(pJson.data ?? []);
    } catch {
      showToast("Gagal memuat data moving pipa.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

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

  const getAvailableStok = (p: PipaOption) =>
    p.good + p.average + p.poor + p.reject || p.stok;

  const handleSelectPipa = (pipaId: string) => {
    const found = pipaList.find((p) => String(p.id) === pipaId);
    const dest = wilayahList.find((w) => w.id !== found?.wilayahId);
    setForm((prev) => ({
      ...prev,
      pipaId,
      wilayahAsalId: found ? String(found.wilayahId) : prev.wilayahAsalId,
      wilayahTujuanId: dest ? String(dest.id) : prev.wilayahTujuanId,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/inventarisasi/moving-pipa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal: form.tanggal,
          wilayahAsalId: Number(form.wilayahAsalId),
          wilayahTujuanId: Number(form.wilayahTujuanId),
          penanggungJawab: form.penanggungJawab,
          keterangan: form.keterangan || null,
          details: [
            {
              pipaId: Number(form.pipaId),
              jumlah: Number(form.jumlah),
              kondisiPipa: form.kondisiPipa,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast("Perpindahan pipa diproses & stok data utama diperbarui.");
      setModalOpen(false);
      await loadData();
      onTransferred?.();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal memproses moving pipa.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <p className="text-xs sm:text-sm text-[#737D75]">
          Pemindahan stok pipa antar FS/wilayah dengan pembaruan stok otomatis pada{" "}
          <strong className="text-[#145E2E]">Data Utama Pipa</strong> &amp; Dashboard.
        </p>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                pipaList.map((p) => ({
                  Kode: p.kodePipa,
                  Jenis: p.jenisPipa,
                  Diameter: p.diameter,
                  Wilayah: p.wilayah?.kode || "-",
                  Good: p.good,
                  Average: p.average,
                  Poor: p.poor,
                  Reject: p.reject,
                  Total: getAvailableStok(p),
                })),
                "StokPipa",
                "stok-pipa-pg1"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1B7A3D]" />
            Laporan Stok Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPDF({
                title: "Riwayat Moving Pipa Antarwilayah – Estate PG 1",
                headers: ["No. Ref", "Tanggal", "Asal", "Tujuan", "Item Pipa", "PJ"],
                rows: rows.map((r) => [
                  r.nomorReferensi,
                  formatDateID(r.tanggal),
                  r.wilayahAsal.kode,
                  r.wilayahTujuan.kode,
                  r.details.map((d) => `${d.pipa.kodePipa} (${d.jumlah})`).join(", "),
                  r.penanggungJawab,
                ]),
                fileName: "laporan-moving-pipa-pg1",
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3EBE3] bg-white px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#1B7A3D]" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={() => {
              if (!ensureAuthenticated()) return;
              if (pipaList.length > 0) handleSelectPipa(String(pipaList[0].id));
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Pindahkan Pipa
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border-[1.5px] border-[#8FA896] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white">
              <tr>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">No. Referensi</th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tanggal</th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Wilayah Asal &rarr; Tujuan</th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Item &amp; Jumlah Pipa</th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Penanggung Jawab</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#737D75]">
                    Memuat riwayat moving pipa...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#737D75]">
                    Belum ada riwayat perpindahan pipa.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]/60">
                    <td className="py-3 px-4 font-bold text-[#145E2E] whitespace-nowrap">{r.nomorReferensi}</td>
                    <td className="py-3 px-4 whitespace-nowrap">{formatDateID(r.tanggal)}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {r.wilayahAsal.kode} &rarr; <strong>{r.wilayahTujuan.kode}</strong>
                    </td>
                    <td className="py-3 px-4">
                      {r.details.map((d) => (
                        <div key={d.id}>
                          <span className="font-semibold">{d.pipa.kodePipa}</span> ({d.pipa.jenisPipa} {d.pipa.diameter}) &times;{" "}
                          <strong>{d.jumlah}</strong> [{d.kondisiPipa}]
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4 text-[#737D75]">{r.penanggungJawab}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">Form Moving Pipa Antarwilayah</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Tanggal Pemindahan</label>
                <input
                  type="date"
                  required
                  value={form.tanggal}
                  onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Pilih Stok Pipa Sumber *</label>
                <select
                  required
                  value={form.pipaId}
                  onChange={(e) => handleSelectPipa(e.target.value)}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                >
                  <option value="">-- Pilih Pipa --</option>
                  {pipaList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kodePipa} ({p.jenisPipa} {p.diameter}) &bull; {p.wilayah?.kode} (Stok: {getAvailableStok(p)} {p.satuan})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Wilayah Asal</label>
                  <select
                    disabled
                    value={form.wilayahAsalId}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-[#F6FAF6]"
                  >
                    {wilayahList.map((w) => (
                      <option key={w.id} value={w.id}>{w.kode}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Wilayah Tujuan *</label>
                  <select
                    required
                    value={form.wilayahTujuanId}
                    onChange={(e) => setForm({ ...form, wilayahTujuanId: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    {wilayahList
                      .filter((w) => String(w.id) !== form.wilayahAsalId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>{w.kode}</option>
                      ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Jumlah Pipa *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.jumlah}
                    onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 text-right"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kondisi / Grade Pipa</label>
                  <select
                    value={form.kondisiPipa}
                    onChange={(e) => setForm({ ...form, kondisiPipa: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    <option value="Good">Good</option>
                    <option value="Average">Average</option>
                    <option value="Poor">Poor</option>
                    <option value="Reject">Reject</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Penanggung Jawab *</label>
                <input
                  required
                  value={form.penanggungJawab}
                  onChange={(e) => setForm({ ...form, penanggungJawab: e.target.value })}
                  placeholder="Nama petugas"
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3EBE3]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#E3EBE3] px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? "Memproses..." : "Pindahkan & Update Stok"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
