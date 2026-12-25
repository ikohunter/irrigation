"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Plus, Search, FileText, Printer, CheckCircle2, Trash2, MapPin, Pencil, X } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import { useRequireAuthAction } from "@/hooks/useRequireAuthAction";
import { exportToPDF } from "@/lib/export-utils";
import { formatDateID } from "@/lib/utils";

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
  wilayah: Wilayah;
}

interface UnitOption {
  id: number;
  kodeUnit: string;
  tipe: string;
  wilayahId: number;
}

interface DetailItem {
  id: number;
  kategoriItem: string;
  referensiId: number | null;
  namaItem: string;
  praJumlah: number;
  satuan: string;
  praKondisi: string;
  afterJumlah: number | null;
  afterKondisi: string | null;
  varianJumlah: number | null;
  keterangan: string | null;
}

interface SerahTerimaWilayahRow {
  id: number;
  nomorDokumen: string;
  pg: string;
  wilayahId: number;
  wilayah: Wilayah;
  fsLabel: string;
  tujuanWilayah: string;
  tglDiserahkan: string;
  tglDikembalikan: string | null;
  praPenyerahNama: string;
  praPenyerahJabatan: string;
  praPenerimaNama: string;
  praPenerimaJabatan: string;
  afterPenyerahNama: string | null;
  afterPenyerahJabatan: string | null;
  afterPenerimaNama: string | null;
  afterPenerimaJabatan: string | null;
  catatanKeluhan: string | null;
  status: string;
  details: DetailItem[];
}

interface DraftItem {
  kategoriItem: "Engine" | "Irrigator" | "Peralatan";
  referensiId: string;
  namaItem: string;
  praJumlah: string;
  satuan: string;
  praKondisi: "Normal" | "Tidak Normal";
  afterJumlah: string;
  afterKondisi: "Normal" | "Tidak Normal";
  keterangan: string;
}

function fmtSlashDate(d: string | null | undefined): string {
  if (!d) return "..../..../........";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function fmtLongDate(d: string | null | undefined): string {
  if (!d) return "-";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

export default function SerahTerimaWilayahPage() {
  const { data: session } = useSession();
  const { showToast } = useToast();
  const { ensureAuthenticated } = useRequireAuthAction();
  const isAdmin = session?.user?.role === "ADMIN";
  const userWilayahId = session?.user?.wilayahId ?? null;
  const isAreaUser = session?.user?.role === "USER" && Boolean(userWilayahId);
  const canEditRow = (rowWilayahId: number) =>
    !session?.user || isAdmin || userWilayahId === rowWilayahId;

  const [rows, setRows] = useState<SerahTerimaWilayahRow[]>([]);
  const [wilayahList, setWilayahList] = useState<Wilayah[]>([]);
  const [lokasiList, setLokasiList] = useState<LokasiWilayah[]>([]);
  const [engines, setEngines] = useState<UnitOption[]>([]);
  const [irrigators, setIrrigators] = useState<UnitOption[]>([]);
  const [search, setSearch] = useState("");
  const [filterWilayah, setFilterWilayah] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [lokasiModalOpen, setLokasiModalOpen] = useState(false);
  const [lokasiSearch, setLokasiSearch] = useState("");
  const [editingLokasiId, setEditingLokasiId] = useState<number | null>(null);
  const [newLokasi, setNewLokasi] = useState({
    wilayahId: "",
    kodeWilayah: "W03",
    kodeLokasi: "",
  });
  const [afterTarget, setAfterTarget] = useState<SerahTerimaWilayahRow | null>(null);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    pg: "PG 1",
    wilayahId: "",
    fsLabel: "",
    tujuanWilayah: "",
    tglDiserahkan: today,
    includeAfter: true,
    tglDikembalikan: today,
    praPenyerahNama: "",
    praPenyerahJabatan: "Ka.Sie Field Support PG 1",
    praPenerimaNama: "",
    praPenerimaJabatan: "",
    afterPenyerahNama: "",
    afterPenyerahJabatan: "",
    afterPenerimaNama: "",
    afterPenerimaJabatan: "Ka.Sie Field Support PG 1",
    catatanKeluhan: "Unit/peralatan kembali lengkap dalam keadaan normal dan siap operasional.",
  });

  const [items, setItems] = useState<DraftItem[]>([
    {
      kategoriItem: "Engine",
      referensiId: "",
      namaItem: "",
      praJumlah: "1",
      satuan: "unit",
      praKondisi: "Normal",
      afterJumlah: "1",
      afterKondisi: "Normal",
      keterangan: "Sesuai",
    },
  ]);

  const [afterForm, setAfterForm] = useState({
    tglDikembalikan: today,
    afterPenyerahNama: "",
    afterPenyerahJabatan: "",
    afterPenerimaNama: "",
    afterPenerimaJabatan: "Ka.Sie Field Support PG 1",
    catatanKeluhan: "Unit/peralatan kembali lengkap dalam keadaan normal dan siap operasional.",
    details: [] as Array<{
      id: number;
      namaItem: string;
      praJumlah: number;
      satuan: string;
      afterJumlah: string;
      afterKondisi: "Normal" | "Tidak Normal";
      keterangan: string;
    }>,
  });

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
      const res = await fetch(`/api/inventarisasi/serah-terima-wilayah?${qs}`);
      const json = await res.json();
      setRows(json.data ?? []);
    } catch {
      showToast("Gagal memuat data serah terima FS ke Wilayah.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, filterWilayah, isAreaUser, userWilayahId, showToast]);

  const loadLokasi = useCallback(async () => {
    try {
      const res = await fetch("/api/inventarisasi/wilayah-lokasi");
      const json = await res.json();
      setLokasiList(json.data ?? []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("/api/wilayah").then((r) => r.json()),
      fetch("/api/inventarisasi/engine?limit=200").then((r) => r.json()),
      fetch("/api/inventarisasi/irrigator?limit=200").then((r) => r.json()),
      fetch("/api/inventarisasi/wilayah-lokasi").then((r) => r.json()),
    ]).then(([w, e, i, l]) => {
      setWilayahList(w.data ?? []);
      setEngines(e.data ?? []);
      setIrrigators(i.data ?? []);
      setLokasiList(l.data ?? []);
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLokasi();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLokasi, isAreaUser, userWilayahId]);

  const openCreateModal = () => {
    if (!ensureAuthenticated()) return;
    const defaultW =
      (isAreaUser && userWilayahId
        ? wilayahList.find((w) => w.id === userWilayahId)
        : wilayahList[0]) ?? null;
    setForm({
      pg: "PG 1",
      wilayahId: defaultW ? String(defaultW.id) : "",
      fsLabel: defaultW ? `FS ${defaultW.kode} PG 1` : "FS PG 1",
      tujuanWilayah: "",
      tglDiserahkan: today,
      includeAfter: true,
      tglDikembalikan: today,
      praPenyerahNama: "",
      praPenyerahJabatan: "Ka.Sie Field Support PG 1",
      praPenerimaNama: "",
      praPenerimaJabatan: "",
      afterPenyerahNama: "",
      afterPenyerahJabatan: "",
      afterPenerimaNama: "",
      afterPenerimaJabatan: "Ka.Sie Field Support PG 1",
      catatanKeluhan: "Unit/peralatan kembali lengkap dalam keadaan normal dan siap operasional.",
    });
    setItems([
      {
        kategoriItem: "Engine",
        referensiId: "",
        namaItem: "",
        praJumlah: "1",
        satuan: "unit",
        praKondisi: "Normal",
        afterJumlah: "1",
        afterKondisi: "Normal",
        keterangan: "Sesuai",
      },
    ]);
    setModalOpen(true);
  };

  const handleWilayahChange = (wIdStr: string) => {
    const w = wilayahList.find((x) => String(x.id) === wIdStr);
    setForm((prev) => ({
      ...prev,
      wilayahId: wIdStr,
      fsLabel: w ? `FS ${w.kode} PG 1` : prev.fsLabel,
    }));
  };

  const updateItem = (idx: number, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleSelectUnit = (idx: number, kategori: "Engine" | "Irrigator", refId: string) => {
    const list = kategori === "Engine" ? engines : irrigators;
    const found = list.find((u) => String(u.id) === refId);
    const label = found
      ? kategori === "Engine"
        ? `Unit Engine , kode : ${found.kodeUnit}`
        : `Unit Irigator, kode : ${found.kodeUnit}`
      : "";
    updateItem(idx, {
      referensiId: refId,
      namaItem: label,
      satuan: "unit",
    });
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        pg: form.pg,
        wilayahId: Number(form.wilayahId),
        fsLabel: form.fsLabel,
        tujuanWilayah: form.tujuanWilayah,
        tglDiserahkan: form.tglDiserahkan,
        tglDikembalikan: form.includeAfter ? form.tglDikembalikan : null,
        praPenyerahNama: form.praPenyerahNama,
        praPenyerahJabatan: form.praPenyerahJabatan,
        praPenerimaNama: form.praPenerimaNama,
        praPenerimaJabatan: form.praPenerimaJabatan || `Ka.${form.tujuanWilayah}`,
        afterPenyerahNama: form.includeAfter
          ? form.afterPenyerahNama || form.praPenerimaNama
          : null,
        afterPenyerahJabatan: form.includeAfter
          ? form.afterPenyerahJabatan || form.praPenerimaJabatan || `Ka.${form.tujuanWilayah}`
          : null,
        afterPenerimaNama: form.includeAfter
          ? form.afterPenerimaNama || form.praPenyerahNama
          : null,
        afterPenerimaJabatan: form.includeAfter
          ? form.afterPenerimaJabatan || form.praPenyerahJabatan
          : null,
        catatanKeluhan: form.catatanKeluhan || null,
        details: items.map((it) => ({
          kategoriItem: it.kategoriItem,
          referensiId: it.referensiId ? Number(it.referensiId) : null,
          namaItem: it.namaItem,
          praJumlah: Number(it.praJumlah) || 1,
          satuan: it.satuan || "unit",
          praKondisi: it.praKondisi,
          afterJumlah: form.includeAfter ? Number(it.afterJumlah) : null,
          afterKondisi: form.includeAfter ? it.afterKondisi : null,
          keterangan: form.includeAfter ? it.keterangan : null,
        })),
      };

      const res = await fetch("/api/inventarisasi/serah-terima-wilayah", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast("Berita acara Serah Terima FS ke Wilayah tersimpan.");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const openAfterModal = (row: SerahTerimaWilayahRow) => {
    if (!ensureAuthenticated()) return;
    setAfterTarget(row);
    setAfterForm({
      tglDikembalikan: row.tglDikembalikan ? row.tglDikembalikan.slice(0, 10) : today,
      afterPenyerahNama: row.afterPenyerahNama || row.praPenerimaNama,
      afterPenyerahJabatan: row.afterPenyerahJabatan || row.praPenerimaJabatan,
      afterPenerimaNama: row.afterPenerimaNama || row.praPenyerahNama,
      afterPenerimaJabatan: row.afterPenerimaJabatan || row.praPenyerahJabatan,
      catatanKeluhan:
        row.catatanKeluhan ||
        "Unit/peralatan kembali lengkap dalam keadaan normal dan siap operasional.",
      details: row.details.map((d) => ({
        id: d.id,
        namaItem: d.namaItem,
        praJumlah: d.praJumlah,
        satuan: d.satuan,
        afterJumlah: String(d.afterJumlah ?? d.praJumlah),
        afterKondisi: (d.afterKondisi as "Normal" | "Tidak Normal") || "Normal",
        keterangan: d.keterangan || "Sesuai",
      })),
    });
  };

  const handleAfterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!afterTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/inventarisasi/serah-terima-wilayah/${afterTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tglDikembalikan: afterForm.tglDikembalikan,
          afterPenyerahNama: afterForm.afterPenyerahNama,
          afterPenyerahJabatan: afterForm.afterPenyerahJabatan,
          afterPenerimaNama: afterForm.afterPenerimaNama,
          afterPenerimaJabatan: afterForm.afterPenerimaJabatan,
          catatanKeluhan: afterForm.catatanKeluhan,
          details: afterForm.details.map((d) => ({
            id: d.id,
            afterJumlah: Number(d.afterJumlah),
            afterKondisi: d.afterKondisi,
            keterangan: d.keterangan,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast("Data After Irigasi berhasil diperbarui.");
      setAfterTarget(null);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal memperbarui.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: SerahTerimaWilayahRow) => {
    if (!confirm(`Hapus dokumen ${row.nomorDokumen}?`)) return;
    const res = await fetch(`/api/inventarisasi/serah-terima-wilayah/${row.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("Dokumen serah terima dihapus.");
      loadData();
    }
  };

  const startEditLokasi = (l: LokasiWilayah) => {
    setEditingLokasiId(l.id);
    setNewLokasi({
      wilayahId: String(l.wilayahId),
      kodeWilayah: l.kodeWilayah,
      kodeLokasi: l.kodeLokasi,
    });
  };

  const cancelEditLokasi = () => {
    setEditingLokasiId(null);
    setNewLokasi((p) => ({ ...p, kodeLokasi: "" }));
  };

  const handleSaveLokasi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const isEdit = editingLokasiId !== null;
      const res = await fetch(
        isEdit
          ? `/api/inventarisasi/wilayah-lokasi/${editingLokasiId}`
          : "/api/inventarisasi/wilayah-lokasi",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            wilayahId: Number(newLokasi.wilayahId),
            kodeWilayah: newLokasi.kodeWilayah,
            kodeLokasi: newLokasi.kodeLokasi,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      showToast(
        isEdit
          ? "Kode lokasi wilayah berhasil diperbarui."
          : "Kode lokasi wilayah berhasil ditambahkan."
      );
      setEditingLokasiId(null);
      setNewLokasi((p) => ({ ...p, kodeLokasi: "" }));
      loadLokasi();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan lokasi.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLokasi = async (id: number) => {
    if (!isAdmin || !confirm("Hapus kode lokasi ini?")) return;
    const res = await fetch(`/api/inventarisasi/wilayah-lokasi/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Kode lokasi dihapus.");
      loadLokasi();
    }
  };

  // Output PDF resmi persis format F/NS/PLT/FM/FS.08 (A4 Landscape)
  const printOfficialPdf = (r: SerahTerimaWilayahRow) => {
    const win = window.open("", "_blank", "width=1120,height=780");
    if (!win) return;

    const docDate = fmtLongDate(r.tglDikembalikan || r.tglDiserahkan);

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Serah Terima Unit dan Peralatan Irigasi - ${r.nomorDokumen}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  html, body { background: #e5e7eb; margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 10px; }
  .no-print { width: 297mm; max-width: calc(100% - 24px); margin: 12px auto 0; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .no-print-btn { background: #145E2E; color: #fff; border: none; border-radius: 6px; padding: 7px 14px; font-size: 11px; font-weight: bold; cursor: pointer; }
  .sheet { width: 297mm; min-height: 210mm; margin: 10px auto 20px; background: #ffffff; padding: 10mm; box-sizing: border-box; box-shadow: 0 4px 20px rgba(0,0,0,0.12); }
  table { border-collapse: collapse; width: 100%; }
  .hdr td { border: 1px solid #111827; padding: 5px 7px; vertical-align: middle; font-size: 9.5px; }
  .main th, .main td { border: 1px solid #111827; padding: 4px 6px; font-size: 9.5px; }
  .main th { text-align: center; font-weight: bold; background: #ffffff; }
  .c { text-align: center; }
  .ttd td { border: 1px solid #111827; padding: 5px 8px; text-align: center; font-size: 9.5px; }
  @media print {
    html, body { background: #ffffff; }
    .no-print { display: none !important; }
    .sheet { width: 100%; min-height: auto; margin: 0; padding: 0; box-shadow: none; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <span style="font-size:11px;font-weight:bold;color:#145E2E;">Pratinjau Cetak F/NS/PLT/FM/FS.08 (A4 Landscape)</span>
    <button type="button" class="no-print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
  </div>
  <div class="sheet">
    <table class="hdr">
      <tr>
        <td style="width:14%;text-align:center;">
          <img src="${window.location.origin}/images/ggf-logo.png" alt="GGF" style="height:30px;object-fit:contain;margin:0 auto 2px;display:block;" />
          <div style="font-weight:bold;font-size:9px;line-height:1.2;">Field Support<br/>Estate</div>
        </td>
        <td style="width:19%;">
          <div>PG &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: <strong>${r.pg}</strong></div>
          <div style="margin-top:3px;">Wilayah &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: <u>${r.fsLabel}</u></div>
          <div style="margin-top:3px;">Tgl diserahkan : <u>${fmtSlashDate(r.tglDiserahkan)}</u></div>
        </td>
        <td style="width:28%;text-align:center;">
          <div style="font-weight:bold;font-size:11px;line-height:1.35;">SERAH TERIMA UNIT DAN<br/>PERALATAN IRIGASI<br/>PRA DAN AFTER IRIGASI</div>
          <div style="font-size:9.5px;margin-top:2px;">Field Support Estate</div>
        </td>
        <td style="width:20%;">
          <div>PG &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: <u>${r.pg}</u></div>
          <div style="margin-top:3px;">Wilayah &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: <u>${r.tujuanWilayah}</u></div>
          <div style="margin-top:3px;">Tgl dikembalikan : <u>${fmtSlashDate(r.tglDikembalikan)}</u></div>
        </td>
        <td style="width:19%;">
          <div>No Doc. &nbsp;&nbsp;: <strong>F/NS/PLT/FM/FS.08</strong></div>
          <div style="margin-top:2px;">Rev. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: 0</div>
          <div style="margin-top:2px;">Page &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: 1</div>
          <div style="margin-top:2px;">Date &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${docDate}</div>
        </td>
      </tr>
    </table>

    <table class="main" style="margin-top:-1px;">
      <thead>
        <tr>
          <th rowspan="3" style="width:4%;">NO.</th>
          <th rowspan="3" style="width:22%;">ITEM YANG DI<br/>SERAHKAN</th>
          <th colspan="3">Pra Irigasi</th>
          <th colspan="3">After Irigasi</th>
          <th colspan="2">Varian</th>
        </tr>
        <tr>
          <th rowspan="2" style="width:9%;">JUMLAH</th>
          <th colspan="2">KONDISI</th>
          <th rowspan="2" style="width:9%;">JUMLAH</th>
          <th colspan="2">KONDISI</th>
          <th rowspan="2" style="width:8%;">Jumlah</th>
          <th rowspan="2" style="width:12%;">Keterangan</th>
        </tr>
        <tr>
          <th style="width:9%;">Normal</th>
          <th style="width:9%;">Tidak Normal</th>
          <th style="width:9%;">Normal</th>
          <th style="width:9%;">Tidak Normal</th>
        </tr>
      </thead>
      <tbody>
        ${r.details
          .map(
            (d, idx) => `
        <tr>
          <td class="c">${idx + 1}</td>
          <td><strong>${d.namaItem}</strong></td>
          <td class="c">${d.praJumlah} ${d.satuan}</td>
          <td class="c">${d.praKondisi === "Normal" ? "v" : "-"}</td>
          <td class="c">${d.praKondisi === "Tidak Normal" ? "v" : "-"}</td>
          <td class="c">${d.afterJumlah !== null ? `${d.afterJumlah} ${d.satuan}` : "-"}</td>
          <td class="c">${d.afterKondisi === "Normal" ? "v" : "-"}</td>
          <td class="c">${d.afterKondisi === "Tidak Normal" ? "v" : "-"}</td>
          <td class="c">${d.varianJumlah !== null ? d.varianJumlah : "-"}</td>
          <td class="c">${d.keterangan || "-"}</td>
        </tr>`
          )
          .join("")}
        <tr>
          <td colspan="10" style="padding:5px 7px;">
            <strong>Catatan keluhan :</strong> ${r.catatanKeluhan || "-"}
          </td>
        </tr>
        <tr><td colspan="10" style="height:14px;"></td></tr>
        <tr><td colspan="10" style="height:14px;"></td></tr>
      </tbody>
    </table>

    <div style="margin:8px 0 4px;font-size:9.5px;">Terbanggi Besar, ${docDate}</div>
    <table class="ttd">
      <tr>
        <td colspan="2" style="font-weight:bold;">Pra Irigasi</td>
        <td colspan="2" style="font-weight:bold;">After Irigasi</td>
      </tr>
      <tr>
        <td style="width:25%;">Yang menyerahkan,</td>
        <td style="width:25%;">Yang menerima,</td>
        <td style="width:25%;">Yang menyerahkan,</td>
        <td style="width:25%;">Yang menerima,</td>
      </tr>
      <tr>
        <td style="height:56px;"></td>
        <td style="height:56px;"></td>
        <td style="height:56px;"></td>
        <td style="height:56px;"></td>
      </tr>
      <tr>
        <td><strong>${r.praPenyerahNama}</strong><br/>${r.praPenyerahJabatan}</td>
        <td><strong>${r.praPenerimaNama}</strong><br/>${r.praPenerimaJabatan}</td>
        <td><strong>${r.afterPenyerahNama || "...................."}</strong><br/>${r.afterPenyerahJabatan || "-"}</td>
        <td><strong>${r.afterPenerimaNama || "...................."}</strong><br/>${r.afterPenerimaJabatan || "-"}</td>
      </tr>
    </table>
  </div>
</body>
</html>`);
    win.document.close();
  };

  const allowedEngines = engines.filter(
    (e) => !form.wilayahId || String(e.wilayahId) === form.wilayahId
  );
  const allowedIrrigators = irrigators.filter(
    (i) => !form.wilayahId || String(i.wilayahId) === form.wilayahId
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-82px)] sm:h-[calc(100dvh-90px)] overflow-hidden">
      <div className="shrink-0 -mx-2.5 sm:-mx-4 lg:-mx-5 px-2.5 sm:px-4 lg:px-5 pb-2.5 mb-2.5 bg-[#F6FAF6] border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-[#26352A] truncate">
            Serah Terima FS ke Wilayah
          </h1>
          <p className="hidden md:block text-xs sm:text-sm text-[#737D75] truncate">
            Serah terima unit &amp; peralatan irigasi Pra dan After Irigasi dari Field Support ke Wilayah (Doc. F/NS/PLT/FM/FS.08).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setNewLokasi({
                  wilayahId: wilayahList[0]?.id ? String(wilayahList[0].id) : "",
                  kodeWilayah: "W03",
                  kodeLokasi: "",
                });
                setLokasiModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#1B7A3D]/40 bg-[#E8F5E9] hover:bg-[#1B7A3D] text-[#145E2E] hover:text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              Kelola Lokasi (Admin)
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportToPDF({
                title: "Rekapitulasi Serah Terima FS ke Wilayah (Pra & After Irigasi)",
                headers: ["No. Dokumen", "FS Asal", "Tujuan Wilayah", "Tgl Serah", "Tgl Kembali", "Status"],
                rows: rows.map((r) => [
                  r.nomorDokumen,
                  r.fsLabel,
                  r.tujuanWilayah,
                  formatDateID(r.tglDiserahkan),
                  r.tglDikembalikan ? formatDateID(r.tglDikembalikan) : "-",
                  r.status,
                ]),
                fileName: "rekap-serah-terima-fs-wilayah",
                docNo: "F/NS/PLT/FM/FS.08",
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E3EBE3] bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#1B7A3D]" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1B7A3D] hover:bg-[#145E2E] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            Buat Serah Terima FS ke Wilayah
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="shrink-0 bg-white rounded-xl border border-[#E3EBE3] p-2.5 sm:p-3 mb-3 flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#737D75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. dokumen, FS, tujuan wilayah..."
            className="w-full rounded-lg border border-[#E3EBE3] pl-8 sm:pl-9 pr-2.5 py-1.5 sm:py-2 text-xs focus:outline-none focus:border-[#1B7A3D]"
          />
        </div>
        <select
          value={isAreaUser ? String(userWilayahId) : filterWilayah}
          disabled={isAreaUser}
          onChange={(e) => setFilterWilayah(e.target.value)}
          className="shrink-0 rounded-lg border border-[#E3EBE3] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs bg-white disabled:bg-[#F6FAF6] disabled:font-semibold"
        >
          {!isAreaUser && <option value="">Semua FS</option>}
          {wilayahList
            .filter((w) => !isAreaUser || w.id === userWilayahId)
            .map((w) => (
              <option key={w.id} value={w.id}>
                FS {w.kode}
              </option>
            ))}
        </select>
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0 flex flex-col bg-white rounded-xl border-[1.5px] border-[#8FA896] overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#145E2E] text-white sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3 font-semibold w-11 text-center whitespace-nowrap border border-[#2B7A46]">No</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">No. Dokumen</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">FS &rarr; Wilayah Tujuan</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Tgl Serah / Kembali</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Item Diserahkan</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Status</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap border border-[#2B7A46]">Aksi &amp; PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EBE3]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#737D75]">
                    Memuat data serah terima FS ke Wilayah...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#737D75]">
                    Belum ada dokumen serah terima FS ke Wilayah.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-[#F6FAF6]">
                    <td className="py-3 px-3 text-center text-[#737D75] font-medium">{idx + 1}</td>
                    <td className="py-3 px-3 font-bold text-[#145E2E] whitespace-nowrap">{r.nomorDokumen}</td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-[#26352A]">{r.fsLabel}</p>
                      <p className="text-[11px] text-[#737D75]">&rarr; {r.tujuanWilayah}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p>Pra: {formatDateID(r.tglDiserahkan)}</p>
                      <p className="text-[11px] text-[#737D75]">
                        After: {r.tglDikembalikan ? formatDateID(r.tglDikembalikan) : "Belum kembali"}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      {r.details.map((d) => (
                        <div key={d.id} className="text-[11px]">
                          <strong>{d.namaItem}</strong> ({d.praJumlah} {d.satuan})
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.status.includes("Selesai")
                            ? "bg-[#E8F5E9] text-[#145E2E]"
                            : "bg-[#FFE477] text-[#5C4500]"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                      {canEditRow(r.wilayahId) && (
                        <button
                          type="button"
                          onClick={() => openAfterModal(r)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E3EBE3] px-2.5 py-1 text-[11px] font-semibold text-[#26352A] hover:bg-[#F6FAF6] cursor-pointer"
                          title="Input / Edit After Irigasi"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#1B7A3D]" />
                          After Irigasi
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => printOfficialPdf(r)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#1B7A3D]/30 bg-[#E8F5E9] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E] hover:bg-[#1B7A3D] hover:text-white cursor-pointer"
                        title="Cetak PDF F/NS/PLT/FM/FS.08"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        PDF FS.08
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="p-1 text-red-500 hover:text-red-700 cursor-pointer align-middle"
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
      </div>

      {/* Modal Buat Serah Terima FS ke Wilayah */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 border-b border-[#E3EBE3] pb-3">
              <div>
                <p className="text-[11px] font-semibold text-[#145E2E]">
                  No Doc. F/NS/PLT/FM/FS.08 &bull; Pra &amp; After Irigasi
                </p>
                <h2 className="text-base font-bold text-[#26352A]">
                  Form Serah Terima FS ke Wilayah
                </h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">FS Asal *</label>
                  <select
                    required
                    disabled={isAreaUser}
                    value={form.wilayahId}
                    onChange={(e) => handleWilayahChange(e.target.value)}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white disabled:bg-[#F6FAF6]"
                  >
                    {wilayahList
                      .filter((w) => !isAreaUser || w.id === userWilayahId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          FS {w.kode}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Label FS *</label>
                  <input
                    required
                    value={form.fsLabel}
                    onChange={(e) => setForm({ ...form, fsLabel: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                    placeholder="FS Lakop PG 1"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Wilayah &amp; Kode Lokasi Tujuan *</label>
                  <input
                    type="text"
                    value={lokasiSearch}
                    onChange={(e) => setLokasiSearch(e.target.value)}
                    placeholder="Cari kode lokasi (cth: W03, 046D, Kolam)..."
                    className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-1.5 text-[11px] mb-1.5"
                  />
                  <select
                    required
                    value={form.tujuanWilayah}
                    onChange={(e) => setForm({ ...form, tujuanWilayah: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2 bg-white"
                  >
                    <option value="">-- Pilih Wilayah &amp; Kode Lokasi --</option>
                    {lokasiList
                      .filter((l) => !form.wilayahId || String(l.wilayahId) === form.wilayahId)
                      .filter(
                        (l) =>
                          !lokasiSearch.trim() ||
                          l.kodeLokasi.toLowerCase().includes(lokasiSearch.toLowerCase())
                      )
                      .map((l) => (
                        <option key={l.id} value={l.kodeLokasi}>
                          {l.kodeLokasi}
                        </option>
                      ))}
                  </select>
                  {lokasiList.filter((l) => !form.wilayahId || String(l.wilayahId) === form.wilayahId).length === 0 && (
                    <p className="text-[10px] text-amber-700 mt-1">
                      Belum ada kode lokasi untuk FS ini. Hanya Admin Master yang dapat menambahkannya.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tgl Diserahkan (Pra) *</label>
                  <input
                    type="date"
                    required
                    value={form.tglDiserahkan}
                    onChange={(e) => setForm({ ...form, tglDiserahkan: e.target.value })}
                    className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-semibold text-[#145E2E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.includeAfter}
                  onChange={(e) => setForm({ ...form, includeAfter: e.target.checked })}
                />
                Sekaligus isi data pengembalian (After Irigasi) sekarang
              </label>

              {/* Daftar Item */}
              <div className="rounded-xl border border-[#E3EBE3] bg-[#FAFDFB] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-[#145E2E]">Item yang Diserahkan</p>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        {
                          kategoriItem: "Peralatan",
                          referensiId: "",
                          namaItem: "",
                          praJumlah: "1",
                          satuan: "pcs",
                          praKondisi: "Normal",
                          afterJumlah: "1",
                          afterKondisi: "Normal",
                          keterangan: "Sesuai",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-[#E8F5E9] px-2.5 py-1 text-[11px] font-semibold text-[#145E2E] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Item
                  </button>
                </div>

                {items.map((it, idx) => (
                  <div key={idx} className="rounded-lg border border-[#E3EBE3] bg-white p-3 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-3">
                        <label className="block font-semibold mb-1">Kategori</label>
                        <select
                          value={it.kategoriItem}
                          onChange={(e) =>
                            updateItem(idx, {
                              kategoriItem: e.target.value as DraftItem["kategoriItem"],
                              referensiId: "",
                              namaItem: "",
                              satuan: e.target.value === "Peralatan" ? "pcs" : "unit",
                            })
                          }
                          className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white"
                        >
                          <option value="Engine">Engine</option>
                          <option value="Irrigator">Irrigator</option>
                          <option value="Peralatan">Peralatan Lainnya</option>
                        </select>
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block font-semibold mb-1">
                          {it.kategoriItem === "Peralatan" ? "Nama Peralatan *" : `Pilih ${it.kategoriItem} *`}
                        </label>
                        {it.kategoriItem === "Peralatan" ? (
                          <input
                            required
                            value={it.namaItem}
                            onChange={(e) => updateItem(idx, { namaItem: e.target.value })}
                            placeholder='Contoh: Valve PVC 2"'
                            className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5"
                          />
                        ) : (
                          <select
                            required
                            value={it.referensiId}
                            onChange={(e) =>
                              handleSelectUnit(
                                idx,
                                it.kategoriItem as "Engine" | "Irrigator",
                                e.target.value
                              )
                            }
                            className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white"
                          >
                            <option value="">-- Pilih --</option>
                            {(it.kategoriItem === "Engine" ? allowedEngines : allowedIrrigators).map(
                              (u) => (
                                <option key={u.id} value={u.id}>
                                  {u.kodeUnit} ({u.tipe})
                                </option>
                              )
                            )}
                          </select>
                        )}
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold mb-1">Pra Jml</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={it.praJumlah}
                          onChange={(e) =>
                            updateItem(idx, {
                              praJumlah: e.target.value,
                              afterJumlah: e.target.value,
                            })
                          }
                          className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5 text-right"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-semibold mb-1">Satuan</label>
                        <input
                          required
                          value={it.satuan}
                          onChange={(e) => updateItem(idx, { satuan: e.target.value })}
                          className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block font-semibold mb-1">Kondisi Pra</label>
                        <select
                          value={it.praKondisi}
                          onChange={(e) =>
                            updateItem(idx, {
                              praKondisi: e.target.value as "Normal" | "Tidak Normal",
                            })
                          }
                          className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white"
                        >
                          <option value="Normal">Normal</option>
                          <option value="Tidak Normal">Tidak Normal</option>
                        </select>
                      </div>
                      {form.includeAfter && (
                        <>
                          <div>
                            <label className="block font-semibold mb-1">After Jml</label>
                            <input
                              type="number"
                              min={0}
                              value={it.afterJumlah}
                              onChange={(e) => updateItem(idx, { afterJumlah: e.target.value })}
                              className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5 text-right"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold mb-1">Kondisi After</label>
                            <select
                              value={it.afterKondisi}
                              onChange={(e) =>
                                updateItem(idx, {
                                  afterKondisi: e.target.value as "Normal" | "Tidak Normal",
                                })
                              }
                              className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5 bg-white"
                            >
                              <option value="Normal">Normal</option>
                              <option value="Tidak Normal">Tidak Normal</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-semibold mb-1">Keterangan</label>
                            <input
                              value={it.keterangan}
                              onChange={(e) => updateItem(idx, { keterangan: e.target.value })}
                              className="w-full rounded-md border border-[#E3EBE3] px-2 py-1.5"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Tanda Tangan Pra & After */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E3EBE3] p-3 space-y-2">
                  <p className="font-bold text-[#145E2E]">Tanda Tangan Pra Irigasi</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Yang menyerahkan (Nama)"
                      value={form.praPenyerahNama}
                      onChange={(e) => setForm({ ...form, praPenyerahNama: e.target.value })}
                      className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                    />
                    <input
                      required
                      placeholder="Jabatan penyerah"
                      value={form.praPenyerahJabatan}
                      onChange={(e) => setForm({ ...form, praPenyerahJabatan: e.target.value })}
                      className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                    />
                    <input
                      required
                      placeholder="Yang menerima (Nama)"
                      value={form.praPenerimaNama}
                      onChange={(e) => setForm({ ...form, praPenerimaNama: e.target.value })}
                      className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                    />
                    <input
                      required
                      placeholder="Jabatan penerima (cth: Ka.Wilayah 3 (054A))"
                      value={form.praPenerimaJabatan}
                      onChange={(e) => setForm({ ...form, praPenerimaJabatan: e.target.value })}
                      className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                    />
                  </div>
                </div>

                {form.includeAfter && (
                  <div className="rounded-xl border border-[#E3EBE3] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[#145E2E]">After Irigasi (Pengembalian)</p>
                      <input
                        type="date"
                        required
                        value={form.tglDikembalikan}
                        onChange={(e) => setForm({ ...form, tglDikembalikan: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2 py-1 text-[11px]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        placeholder="Yang menyerahkan (default: Penerima Pra)"
                        value={form.afterPenyerahNama}
                        onChange={(e) => setForm({ ...form, afterPenyerahNama: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                      />
                      <input
                        placeholder="Jabatan penyerah"
                        value={form.afterPenyerahJabatan}
                        onChange={(e) => setForm({ ...form, afterPenyerahJabatan: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                      />
                      <input
                        placeholder="Yang menerima (default: Penyerah Pra)"
                        value={form.afterPenerimaNama}
                        onChange={(e) => setForm({ ...form, afterPenerimaNama: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                      />
                      <input
                        placeholder="Jabatan penerima"
                        value={form.afterPenerimaJabatan}
                        onChange={(e) => setForm({ ...form, afterPenerimaJabatan: e.target.value })}
                        className="rounded-md border border-[#E3EBE3] px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1">Catatan Keluhan</label>
                <textarea
                  rows={2}
                  value={form.catatanKeluhan}
                  onChange={(e) => setForm({ ...form, catatanKeluhan: e.target.value })}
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
                  {saving ? "Menyimpan..." : "Simpan Dokumen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lengkapi / Edit After Irigasi */}
      {afterTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#26352A]">
                Update After Irigasi &bull; {afterTarget.nomorDokumen}
              </h2>
              <button type="button" onClick={() => setAfterTarget(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>
            <form onSubmit={handleAfterSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Tgl Dikembalikan *</label>
                <input
                  type="date"
                  required
                  value={afterForm.tglDikembalikan}
                  onChange={(e) => setAfterForm({ ...afterForm, tglDikembalikan: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <div className="space-y-2">
                {afterForm.details.map((d, idx) => (
                  <div key={d.id} className="grid grid-cols-12 gap-2 items-center border border-[#E3EBE3] rounded-lg p-2.5">
                    <div className="col-span-5 font-semibold">{d.namaItem} (Pra: {d.praJumlah} {d.satuan})</div>
                    <input
                      type="number"
                      min={0}
                      value={d.afterJumlah}
                      onChange={(e) =>
                        setAfterForm((p) => ({
                          ...p,
                          details: p.details.map((x, i) =>
                            i === idx ? { ...x, afterJumlah: e.target.value } : x
                          ),
                        }))
                      }
                      className="col-span-2 rounded-md border border-[#E3EBE3] px-2 py-1 text-right"
                    />
                    <select
                      value={d.afterKondisi}
                      onChange={(e) =>
                        setAfterForm((p) => ({
                          ...p,
                          details: p.details.map((x, i) =>
                            i === idx
                              ? { ...x, afterKondisi: e.target.value as "Normal" | "Tidak Normal" }
                              : x
                          ),
                        }))
                      }
                      className="col-span-3 rounded-md border border-[#E3EBE3] px-2 py-1 bg-white"
                    >
                      <option value="Normal">Normal</option>
                      <option value="Tidak Normal">Tidak Normal</option>
                    </select>
                    <input
                      value={d.keterangan}
                      onChange={(e) =>
                        setAfterForm((p) => ({
                          ...p,
                          details: p.details.map((x, i) =>
                            i === idx ? { ...x, keterangan: e.target.value } : x
                          ),
                        }))
                      }
                      className="col-span-2 rounded-md border border-[#E3EBE3] px-2 py-1"
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Yang menyerahkan"
                  value={afterForm.afterPenyerahNama}
                  onChange={(e) => setAfterForm({ ...afterForm, afterPenyerahNama: e.target.value })}
                  className="rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
                <input
                  required
                  placeholder="Jabatan menyerahkan"
                  value={afterForm.afterPenyerahJabatan}
                  onChange={(e) => setAfterForm({ ...afterForm, afterPenyerahJabatan: e.target.value })}
                  className="rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
                <input
                  required
                  placeholder="Yang menerima"
                  value={afterForm.afterPenerimaNama}
                  onChange={(e) => setAfterForm({ ...afterForm, afterPenerimaNama: e.target.value })}
                  className="rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
                <input
                  required
                  placeholder="Jabatan menerima"
                  value={afterForm.afterPenerimaJabatan}
                  onChange={(e) => setAfterForm({ ...afterForm, afterPenerimaJabatan: e.target.value })}
                  className="rounded-lg border border-[#E3EBE3] px-3 py-2"
                />
              </div>
              <textarea
                rows={2}
                value={afterForm.catatanKeluhan}
                onChange={(e) => setAfterForm({ ...afterForm, catatanKeluhan: e.target.value })}
                className="w-full rounded-lg border border-[#E3EBE3] px-3 py-2"
                placeholder="Catatan keluhan..."
              />
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E3EBE3]">
                <button
                  type="button"
                  onClick={() => setAfterTarget(null)}
                  className="rounded-lg border border-[#E3EBE3] px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan After Irigasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kelola Wilayah & Kode Lokasi (Khusus Admin Master) */}
      {lokasiModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E3EBE3] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 border-b border-[#E3EBE3] pb-3">
              <div>
                <p className="text-[11px] font-semibold text-[#145E2E]">Otoritas Admin Master</p>
                <h2 className="text-base font-bold text-[#26352A]">
                  Kelola Wilayah &amp; Kode Lokasi FS
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLokasiModalOpen(false);
                  setEditingLokasiId(null);
                }}
                className="cursor-pointer"
              >
                <X className="h-5 w-5 text-[#737D75]" />
              </button>
            </div>

            <form onSubmit={handleSaveLokasi} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs mb-4 bg-[#FAFDFB] p-3.5 rounded-xl border border-[#E3EBE3]">
              <div className="sm:col-span-3">
                <label className="block font-semibold mb-1">FS *</label>
                <select
                  required
                  value={newLokasi.wilayahId}
                  onChange={(e) => setNewLokasi({ ...newLokasi, wilayahId: e.target.value })}
                  className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-2 bg-white"
                >
                  {wilayahList.map((w) => (
                    <option key={w.id} value={w.id}>
                      FS {w.kode}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block font-semibold mb-1">Kode Wilayah *</label>
                <input
                  required
                  value={newLokasi.kodeWilayah}
                  onChange={(e) => setNewLokasi({ ...newLokasi, kodeWilayah: e.target.value })}
                  placeholder="W01 / W03 / W04"
                  className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-2 bg-white"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block font-semibold mb-1">Kode Lokasi *</label>
                <input
                  required
                  value={newLokasi.kodeLokasi}
                  onChange={(e) => setNewLokasi({ ...newLokasi, kodeLokasi: e.target.value })}
                  placeholder="W01 (001C 006B)"
                  className="w-full rounded-lg border border-[#E3EBE3] px-2.5 py-2 bg-white"
                />
              </div>
              <div className="sm:col-span-2 flex items-end gap-1.5">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-lg bg-[#1B7A3D] hover:bg-[#145E2E] text-white py-2 font-semibold cursor-pointer"
                >
                  {editingLokasiId ? "Simpan" : "Tambah"}
                </button>
                {editingLokasiId !== null && (
                  <button
                    type="button"
                    onClick={cancelEditLokasi}
                    className="rounded-lg border border-[#E3EBE3] bg-white px-2.5 py-2 font-semibold text-[#737D75] hover:text-[#26352A] cursor-pointer"
                    title="Batal edit"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            <div className="max-h-72 overflow-y-auto border border-[#E3EBE3] rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#145E2E] text-white sticky top-0">
                  <tr>
                    <th className="py-2 px-3">FS</th>
                    <th className="py-2 px-3">Wilayah</th>
                    <th className="py-2 px-3">Kode Lokasi</th>
                    <th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3EBE3]">
                  {lokasiList
                    .filter((l) => !newLokasi.wilayahId || String(l.wilayahId) === newLokasi.wilayahId)
                    .map((l) => (
                      <tr key={l.id} className="hover:bg-[#F6FAF6]">
                        <td className="py-2 px-3 font-semibold">FS {l.wilayah?.kode}</td>
                        <td className="py-2 px-3">{l.kodeWilayah}</td>
                        <td className="py-2 px-3 font-medium text-[#145E2E]">{l.kodeLokasi}</td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditLokasi(l)}
                            title="Edit kode lokasi"
                            className="p-1 text-[#1B7A3D] hover:text-[#145E2E] cursor-pointer mr-1"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLokasi(l.id)}
                            title="Hapus kode lokasi"
                            className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
