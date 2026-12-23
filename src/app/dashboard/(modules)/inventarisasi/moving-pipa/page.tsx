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

export default function MovingPipaPage() {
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
    kondisiPipa: "Baik",
    penanggungJawab: "",
    keterangan: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, pRes] = await Promise.all([
        fetch("/api/inventarisasi/moving-pipa"),
        fetch("/api/inventarisasi/pipa?limit=100"),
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
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleSelectPipa = (pipaIdStr: string) => {
    const found = pipaList.find((p) => String(p.id) === pipaIdStr);
    if (found) {
      setForm((prev) => ({
        ...prev,
        pipaId: pipaIdStr,
        wilayahAsalId: String(found.wilayahId),
      }));
    }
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
          keterangan: form.keterangan,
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
      showToast(`Mutasi pipa ${json.data.nomorReferensi} berhasil diproses.`);
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal memindahkan pipa.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#26352A]">Moving Pipa Antarwilayah</h1>
          <p className="text-sm text-[#737D75] mt-1">
            Pemindahan stok pipa antarwilayah dengan pembaruan stok otomatis di setiap gudang wilayah.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                pipaList.map((p) => ({
                  "Kode Pipa": p.kodePipa,
                  Jenis: p.jenisPipa,
                  Diameter: p.diameter,
                  Wilayah: p.wilayah.nama,
                  "Stok Saat Ini": p.stok,
                })),
                "Stok Pipa per Wilayah",
                "laporan-stok-pipa-pg1"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[#1B7A3D]" />
            Laporan Stok Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPDF({
                title: "Riwayat Perpindahan Pipa Antarwilayah",
                headers: ["No. Referensi", "Tanggal", "Asal", "Tujuan", "Detail Pipa", "Penanggung Jawab"],
                rows: rows.map((r) => [
                  r.nomorReferensi,
                  formatDateID(r.tanggal),
                  r.wilayahAsal.kode,
                  r.wilayahTujuan.kode,
                  r.details.map((d) => `${d.pipa.kodePipa} (${d.jumlah})`).join(", "),
                  r.penanggungJawab,
                ]),
                fileName: "riwayat-moving-pipa-pg1",
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#1B7A3D]" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={() => {
              if (!ensureAuthenticated()) return;
              setModalOpen(true);
            }}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Pindahkan Pipa
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F6FAF6] border-b border-slate-200 text-[#737D75]">
              <tr>
                <th className="py-3 px-4 font-semibold">No. Referensi</th>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">Wilayah Asal &rarr; Tujuan</th>
                <th className="py-3 px-4 font-semibold">Item & Jumlah Pipa</th>
                <th className="py-3 px-4 font-semibold">Penanggung Jawab</th>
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
                    <td className="py-3 px-4 font-bold text-[#145E2E]">{r.nomorReferensi}</td>
                    <td className="py-3 px-4">{formatDateID(r.tanggal)}</td>
                    <td className="py-3 px-4">
                      {r.wilayahAsal.kode} &rarr; <strong>{r.wilayahTujuan.kode}</strong>
                    </td>
                    <td className="py-3 px-4">
                      {r.details.map((d) => (
                        <div key={d.id}>
                          <strong>{d.pipa.kodePipa}</strong> ({d.pipa.jenisPipa}{" "}
                          {d.pipa.diameter}) &times; {d.jumlah} [{d.kondisiPipa}]
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4">{r.penanggungJawab}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                Form Perpindahan Pipa (Moving Pipa)
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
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
                <label className="block font-semibold mb-1">Pilih Pipa Asal *</label>
                <select
                  required
                  value={form.pipaId}
                  onChange={(e) => handleSelectPipa(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">-- Pilih Pipa --</option>
                  {pipaList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kodePipa} ({p.jenisPipa} {p.diameter}) - {p.wilayah.kode} [Stok: {p.stok}]
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Wilayah Tujuan *</label>
                  <select
                    required
                    value={form.wilayahTujuanId}
                    onChange={(e) => setForm({ ...form, wilayahTujuanId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">-- Pilih Tujuan --</option>
                    {wilayahList.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.kode} - {w.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Jumlah Pipa *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.jumlah}
                    onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Kondisi Pipa</label>
                  <select
                    value={form.kondisiPipa}
                    onChange={(e) => setForm({ ...form, kondisiPipa: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="Baik">Baik</option>
                    <option value="Perlu Perhatian">Perlu Perhatian</option>
                    <option value="Rusak">Rusak</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Penanggung Jawab *</label>
                  <input
                    required
                    value={form.penanggungJawab}
                    onChange={(e) => setForm({ ...form, penanggungJawab: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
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
                  {saving ? "Memproses..." : "Simpan Perpindahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
