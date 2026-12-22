import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { DEFAULT_PDF_SETTINGS, type PdfSettings } from "@/lib/pdf-settings";

export function exportToExcel(
  rows: Record<string, unknown>[],
  sheetName: string,
  fileName: string
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

let cachedLogo: { dataUrl: string; aspect: number } | null = null;

async function loadGgfLogo(): Promise<{ dataUrl: string; aspect: number } | null> {
  if (cachedLogo) return cachedLogo;
  if (typeof window === "undefined") return null;

  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Logo load failed"));
      img.src = "/images/ggf-logo.png";
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || 200;
    canvas.height = img.naturalHeight || 80;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    cachedLogo = {
      dataUrl: canvas.toDataURL("image/png"),
      aspect: canvas.width / canvas.height,
    };
    return cachedLogo;
  } catch {
    return null;
  }
}

async function fetchPdfSettings(): Promise<PdfSettings> {
  if (typeof window === "undefined") return DEFAULT_PDF_SETTINGS;
  try {
    const res = await fetch("/api/admin/pdf-settings", { cache: "no-store" });
    if (!res.ok) return DEFAULT_PDF_SETTINGS;
    const json = await res.json();
    return { ...DEFAULT_PDF_SETTINGS, ...(json.data || {}) };
  } catch {
    return DEFAULT_PDF_SETTINGS;
  }
}

export async function exportToPDF(params: {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number)[][];
  fileName: string;
  orientation?: "portrait" | "landscape";
  docNo?: string;
  rev?: string;
}) {
  const orientation = params.orientation ?? "landscape";
  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  const [logo, settings] = await Promise.all([loadGgfLogo(), fetchPdfSettings()]);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const now = new Date();
  const monthsEn = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const tanggalAuto = `${now.getDate()} ${monthsEn[now.getMonth()]} ${now.getFullYear()}`;
  const periodeAuto = `Upd. ${monthsEn[now.getMonth()]} ${now.getFullYear()}`;

  // 1. Logo GGF saja di sebelah kiri
  if (logo) {
    const logoH = orientation === "landscape" ? 13 : 11;
    const logoW = Math.min(34, logoH * logo.aspect);
    doc.addImage(logo.dataUrl, "PNG", margin, 10, logoW, logoH);
  }

  // 2. Kotak Info Dokumen di sebelah kanan (dapat diatur Admin di Pengaturan)
  const boxW = orientation === "landscape" ? 54 : 46;
  const labelW = orientation === "landscape" ? 18 : 15;
  const boxX = pageWidth - margin - boxW;
  const boxY = 7;
  const rowH = 5.2;
  const docNoVal = params.docNo ?? settings.docNo;
  const revVal = params.rev ?? settings.rev;
  const tanggalVal = settings.tanggal?.trim() ? settings.tanggal : tanggalAuto;
  const periodeVal = settings.periode?.trim() ? settings.periode : periodeAuto;

  const metaRows = [
    ["No Doc.", docNoVal || ""],
    ["Rev.", revVal || "0"],
    ["Tanggal", tanggalVal],
    ["Periode", periodeVal],
  ];

  doc.setDrawColor(160, 188, 166);
  doc.setLineWidth(0.25);
  metaRows.forEach(([label, val], idx) => {
    const ry = boxY + idx * rowH;
    doc.setFillColor(232, 245, 233);
    doc.rect(boxX, ry, labelW, rowH, "FD");
    doc.setFillColor(255, 255, 255);
    doc.rect(boxX + labelW, ry, boxW - labelW, rowH, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(orientation === "landscape" ? 7 : 6.2);
    doc.setTextColor(20, 94, 46);
    doc.text(label, boxX + 1.5, ry + 3.6);

    doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
    doc.setTextColor(38, 53, 42);
    if (val) {
      doc.text(val, boxX + labelW + 1.5, ry + 3.6);
    }
  });

  // 3. Teks Kop Tengah
  const centerX = orientation === "landscape" ? pageWidth / 2 : (margin + 28 + boxX) / 2;
  const maxCenterW = boxX - (margin + 32) - 4;

  doc.setTextColor(20, 94, 46);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(orientation === "landscape" ? 13.5 : 11);
  doc.text("PT GREAT GIANT PINEAPPLE", centerX, 11, { align: "center" });

  doc.setTextColor(38, 53, 42);
  doc.setFontSize(orientation === "landscape" ? 8.5 : 7.2);
  doc.text("PLANTATION GROUP 1 (PG 1) • FIELD SUPPORT", centerX, 15.5, {
    align: "center",
  });

  doc.setTextColor(95, 107, 99);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(orientation === "landscape" ? 6.8 : 5.8);
  doc.text(
    "Jl. Raya Lintas Timur Arah Menggala KM 77, Terbanggi Besar, Kabupaten Lampung Tengah, Provinsi Lampung 34163",
    centerX,
    19.5,
    { align: "center", maxWidth: Math.max(90, maxCenterW) }
  );

  // Pill judul dokumen
  const docTitle = params.title.toUpperCase();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(orientation === "landscape" ? 8.5 : 7.2);
  const titleTextW = doc.getTextWidth(docTitle);
  const pillW = Math.min(Math.max(titleTextW + 12, 70), Math.max(100, maxCenterW));
  const pillH = 6.2;
  const pillX = centerX - pillW / 2;
  const pillY = 22.5;

  doc.setFillColor(232, 245, 233);
  doc.setDrawColor(129, 199, 132);
  doc.setLineWidth(0.3);
  doc.roundedRect(pillX, pillY, pillW, pillH, 1.5, 1.5, "FD");

  doc.setTextColor(20, 94, 46);
  doc.text(docTitle, centerX, pillY + 4.3, {
    align: "center",
    maxWidth: pillW - 4,
  });

  // Garis pemisah bawah kop
  const headerBottomY = 31;
  doc.setDrawColor(129, 199, 132);
  doc.setLineWidth(0.4);
  doc.line(margin, headerBottomY, pageWidth - margin, headerBottomY);

  let startY = headerBottomY + 4;
  if (params.subtitle) {
    doc.setTextColor(115, 125, 117);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(params.subtitle, margin, startY, { maxWidth: pageWidth - margin * 2 });
    startY += 5;
  }

  autoTable(doc, {
    startY,
    margin: { left: margin, right: margin },
    theme: "grid",
    head: [params.headers],
    body: params.rows,
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [38, 53, 42],
      lineColor: [130, 158, 136],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [27, 122, 61],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      lineColor: [20, 94, 46],
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [241, 248, 241],
    },
    tableLineColor: [130, 158, 136],
    tableLineWidth: 0.3,
  });

  // 4. Blok Tanda Tangan di bagian paling bawah
  const lastTableY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ??
    startY + 20;
  let sigY = lastTableY + 12;
  if (sigY + 34 > pageHeight - 10) {
    doc.addPage();
    sigY = 22;
  }

  const leftSigX = margin + 40;
  const rightSigX = pageWidth - margin - 40;

  doc.setTextColor(38, 53, 42);
  doc.setFontSize(9);

  // Kiri: Diperiksa oleh
  doc.setFont("helvetica", "normal");
  doc.text(settings.diperiksaLabel || "Diperiksa oleh", leftSigX, sigY, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.text(settings.diperiksaJabatan || "Kabag FS Estate PG 1", leftSigX, sigY + 5, {
    align: "center",
  });
  const leftName = settings.diperiksaNama || "Himawan";
  doc.text(leftName, leftSigX, sigY + 26, { align: "center" });
  const leftNameW = doc.getTextWidth(leftName);
  doc.setDrawColor(38, 53, 42);
  doc.setLineWidth(0.3);
  doc.line(leftSigX - leftNameW / 2 - 2, sigY + 27, leftSigX + leftNameW / 2 + 2, sigY + 27);

  // Kanan: Menyetujui
  doc.setFont("helvetica", "normal");
  doc.text(settings.menyetujuiLabel || "Menyetujui,", rightSigX, sigY, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.text(settings.menyetujuiJabatan || "Kepala Bagian SDI", rightSigX, sigY + 5, {
    align: "center",
  });
  const rightName = settings.menyetujuiNama || "Abdul Haris Siregar";
  doc.text(rightName, rightSigX, sigY + 26, { align: "center" });
  const rightNameW = doc.getTextWidth(rightName);
  doc.line(rightSigX - rightNameW / 2 - 2, sigY + 27, rightSigX + rightNameW / 2 + 2, sigY + 27);

  doc.save(`${params.fileName}.pdf`);
}
