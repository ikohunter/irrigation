"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  MapPin,
  Plus,
  Search,
  Pencil,
  Trash2,
  ShieldAlert,
  X,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";

interface Wilayah {
  id: number;
  kode: string;
  nama: string;
}

interface LokasiWilayah {
  id: number;
  wilayahId: number;
  kodeWilayah: string;
  kodeLokasi: string;
  namaLokasi: string | null;
  wilayah?: { id: number; kode: string; nama: string };
}

export default function MasterWilayahPage() {
  const { data: session, status } = useSession();
  const { showToast } = useToast();
  const isAdmin = session?.user?.role === "ADMIN";

  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [lokasiList, setLokasiList] = useState<LokasiWilayah[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedWilayahId, setSelectedWilayahId] = useState<string>("all");
  const [selectedKodeWilayah, setSelectedKodeWilayah] = useState<string>("all");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    wilayahId: "",
    kodeWilayah: "",
    kodeLokasi: "",
    namaLokasi: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, lRes] = await Promise.all([
        fetch("/api/wilayah").then((r) => r.json()),
        fetch("/api/inventarisasi/wilayah-lokasi").then((r) => r.json()),
      ]);
      const wData: Wilayah[] = wRes.data ?? [];
      setWilayahList(wData);
      setLokasiList(lRes.data ?? []);
    } catch {
      showToast("Gagal memuat data master wilayah & kode lokasi.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (status === "authenticated" && isAdmin) {
      const timer = setTimeout(() => {
        void loadData();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [status, isAdmin, loadData]);

  const countsByWilayah = useMemo(() => {
    const map = new Map<number, number>();
    for (const l of lokasiList) {
      map.set(l.wilayahId, (map.get(l.wilayahId) ?? 0) + 1);
    }
    return map;
  }, [lokasiList]);

  const availableKodeWilayah = useMemo(() => {
    const set = new Set<string>();
    for (const l of lokasiList) {
      if (selectedWilayahId === "all" || String(l.wilayahId) === selectedWilayahId) {
        set.add(l.kodeWilayah);
      }
    }
    return Array.from(set).sort();
  }, [lokasiList, selectedWilayahId]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lokasiList.filter((l) => {
      if (selectedWilayahId !== "all" && String(l.wilayahId) !== selectedWilayahId) {
        return false;
      }
      if (selectedKodeWilayah !== "all" && l.kodeWilayah !== selectedKodeWilayah) {
        return false;
      }
      if (q) {
        const hay = `${l.wilayah?.kode ?? ""} ${l.kodeWilayah} ${l.kodeLokasi} ${l.namaLokasi ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [lokasiList, selectedWilayahId, selectedKodeWilayah, search]);

  const openAddModal = () => {
    const defaultW =
      selectedWilayahId !== "all"
        ? wilayahList.find((w) => String(w.id) === selectedWilayahId)
        : wilayahList[0];
    setEditingId(null);
    setForm({
      wilayahId: defaultW ? String(defaultW.id) : "",
      kodeWilayah: selectedKodeWilayah !== "all" ? selectedKodeWilayah : "",
      kodeLokasi: "",
      namaLokasi: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (row: LokasiWilayah) => {
    setEditingId(row.id);
    setForm({
      wilayahId: String(row.wilayahId),
      kodeWilayah: row.kodeWilayah,
      kodeLokasi: row.kodeLokasi,
      namaLokasi: row.namaLokasi ?? "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const isEdit = editingId !== null;
      const res = await fetch(
        isEdit
          ? `/api/inventarisasi/wilayah-lokasi/${editingId}`
          : "/api/inventarisasi/wilayah-lokasi",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            wilayahId: Number(form.wilayahId),
            kodeWilayah: form.kodeWilayah.trim(),
            kodeLokasi: form.kodeLokasi.trim(),
            namaLokasi: form.namaLokasi.trim() || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menyimpan data.");
      showToast(
        isEdit
          ? "Data wilayah & kode lokasi berhasil diperbarui."
          : "Data wilayah & kode lokasi berhasil ditambahkan."
      );
      setModalOpen(false);
      setEditingId(null);
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan data.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: LokasiWilayah) => {
    if (!isAdmin) return;
    if (!confirm(`Hapus kode lokasi "${row.kodeLokasi}" (${row.wilayah?.kode ?? ""})?`)) return;
    try {
      const res = await fetch(`/api/inventarisasi/wilayah-lokasi/${row.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghapus data.");
      showToast("Kode lokasi berhasil dihapus.");
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus data.", "error");
    }
  };

  if (status === "loading") {
    return (
      <div className="p-8 text-center text-sm text-[#737D75]">
        Memeriksa hak akses Admin Master...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto mt-12 bg-white rounded-2xl border border-red-200 p-8 text-center shadow-xs">
        <div className="mx-auto w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-3">
          <ShieldAlert className="h-6 w-6 text-red-600" />
        </div>
        <h1 className="text-lg font-bold text-[#26352A] mb-1">Akses Khusus Admin Master</h1>
        <p className="text-xs text-[#737D75]">
          Menu pengelolaan Data Wilayah &amp; Kode Lokasi (Lakop, Kijung, dan Divisi 2) hanya dapat
          diakses oleh akun <strong>Admin Master</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#145E2E] mb-1.5">
            <MapPin className="h-3.5 w-3.5" />
            <span>Otoritas Admin Master</span>
          </div>
          <h1 className="text-2xl font-bold text-[#26352A]">
            Master Wilayah &amp; Kode Lokasi Irigasi
          </h1>
          <p className="text-xs text-[#737D75] mt-0.5">
            Kelola (tambah, edit, dan hapus) data wilayah serta kode lokasi untuk Admin, FS Lakop,
            FS Kijung, dan FS Divisi 2.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2.5 text-xs font-semibold transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Wilayah &amp; Kode</span>
        </button>
      </div>

      {/* Ringkasan per FS (Klik untuk filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setSelectedWilayahId("all");
            setSelectedKodeWilayah("all");
          }}
          className={`text-left rounded-xl border p-4 transition cursor-pointer ${
            selectedWilayahId === "all"
              ? "border-[#1B7A3D] bg-[#F2FAF4] shadow-xs"
              : "border-[#E3EBE3] bg-white hover:bg-[#FAFDFB]"
          }`}
        >
          <p className="text-[11px] font-semibold text-[#737D75]">Semua FS (Admin Master)</p>
          <p className="text-2xl font-bold text-[#145E2E] mt-1 tabular-nums">
            {lokasiList.length}
          </p>
          <p className="text-[11px] text-[#737D75] mt-0.5">Total kode lokasi terdaftar</p>
        </button>

        {wilayahList.map((w) => {
          const active = selectedWilayahId === String(w.id);
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => {
                setSelectedWilayahId(String(w.id));
                setSelectedKodeWilayah("all");
              }}
              className={`text-left rounded-xl border p-4 transition cursor-pointer ${
                active
                  ? "border-[#1B7A3D] bg-[#F2FAF4] shadow-xs"
                  : "border-[#E3EBE3] bg-white hover:bg-[#FAFDFB]"
              }`}
            >
              <p className="text-[11px] font-semibold text-[#737D75]">FS {w.kode}</p>
              <p className="text-2xl font-bold text-[#26352A] mt-1 tabular-nums">
                {countsByWilayah.get(w.id) ?? 0}
              </p>
              <p className="text-[11px] text-[#737D75] mt-0.5">{w.nama}</p>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-[#E3EBE3] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode wilayah (W01-W07), kode lokasi, atau keterangan..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#1B7A3D]"
          />
        </div>

        <select
          value={selectedWilayahId}
          onChange={(e) => {
            setSelectedWilayahId(e.target.value);
            setSelectedKodeWilayah("all");
          }}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="all">Semua FS (Admin)</option>
          {wilayahList.map((w) => (
            <option key={w.id} value={w.id}>
              FS {w.kode}
            </option>
          ))}
        </select>

        <select
          value={selectedKodeWilayah}
          onChange={(e) => setSelectedKodeWilayah(e.target.value)}
          className="rounded-lg border border-[#E3EBE3] px-3 py-2 text-xs bg-white"
        >
          <option value="all">Semua Kode Wilayah</option>
          {availableKodeWilayah.map((kw) => (
            <option key={kw} value={kw}>
              {kw}
            </option>
          ))}
        </select>
      </div>

      {/* Tabel Data Wilayah & Kode Lokasi */}
      <div className="bg-white rounded-xl border border-[#E3EBE3] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white">
              <tr>
                <th className="py-3 px-4 w-12 text-right">No</th>
                <th className="py-3 px-4">FS / Area</th>
                <th className="py-3 px-4">Kode Wilayah</th>
                <th className="py-3 px-4">Kode Lokasi</th>
                <th className="py-3 px-4">Nama / Keterangan Lokasi</th>
                <th className="py-3 px-4 text-right w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#737D75]">
                    Memuat data wilayah &amp; kode lokasi...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#737D75]">
                    Tidak ada data kode lokasi yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-2.5 px-4 text-right tabular-nums text-[#737D75]">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#26352A]">
                      FS {row.wilayah?.kode ?? "-"}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="inline-block rounded-md bg-[#E8F5E9] text-[#145E2E] px-2 py-0.5 font-semibold">
                        {row.kodeWilayah}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#145E2E]">
                      {row.kodeLokasi}
                    </td>
                    <td className="py-2.5 px-4 text-[#737D75]">
                      {row.namaLokasi || "-"}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        title="Edit wilayah & kode lokasi"
                        className="inline-flex items-center justify-center p-1.5 rounded-md text-[#1B7A3D] hover:bg-[#E8F5E9] cursor-pointer mr-1"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        title="Hapus kode lokasi"
                        className="inline-flex items-center justify-center p-1.5 rounded-md text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-[#E3EBE3] bg-[#FAFDFB] text-[11px] text-[#737D75] flex justify-between items-center">
          <span>
            Menampilkan <strong className="text-[#26352A]">{filteredRows.length}</strong> dari{" "}
            <strong className="text-[#26352A]">{lokasiList.length}</strong> kode lokasi
          </span>
          <span>Hak Akses: Admin Master</span>
        </div>
      </div>

      {/* Modal Tambah / Edit Wilayah & Kode Lokasi */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E3EBE3]">
              <div>
                <p className="text-[11px] font-semibold text-[#145E2E]">Otoritas Admin Master</p>
                <h2 className="text-base font-bold text-[#26352A]">
                  {editingId !== null ? "Edit Wilayah & Kode Lokasi" : "Tambah Wilayah & Kode Lokasi"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingId(null);
                }}
                className="cursor-pointer"
              >
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">FS / Area *</label>
                <select
                  required
                  value={form.wilayahId}
                  onChange={(e) => setForm({ ...form, wilayahId: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                >
                  <option value="">-- Pilih FS --</option>
                  {wilayahList.map((w) => (
                    <option key={w.id} value={w.id}>
                      FS {w.kode} ({w.nama})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Kode Wilayah *</label>
                <input
                  required
                  value={form.kodeWilayah}
                  onChange={(e) => setForm({ ...form, kodeWilayah: e.target.value })}
                  placeholder="Contoh: W01, W03, W05"
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Kode Lokasi *</label>
                <input
                  required
                  value={form.kodeLokasi}
                  onChange={(e) => setForm({ ...form, kodeLokasi: e.target.value })}
                  placeholder="Contoh: W05 (069B2 070A)"
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  Nama / Keterangan Lokasi (Opsional)
                </label>
                <input
                  value={form.namaLokasi}
                  onChange={(e) => setForm({ ...form, namaLokasi: e.target.value })}
                  placeholder="Keterangan tambahan blok/kolam..."
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3EBE3]">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    setEditingId(null);
                  }}
                  className="rounded-lg border border-[#E3EBE3] px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : editingId !== null ? "Simpan Perubahan" : "Tambah Data"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
