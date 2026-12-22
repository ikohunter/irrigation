export interface PdfSettings {
  docNo: string;
  rev: string;
  tanggal: string;
  periode: string;
  diperiksaLabel: string;
  diperiksaJabatan: string;
  diperiksaNama: string;
  menyetujuiLabel: string;
  menyetujuiJabatan: string;
  menyetujuiNama: string;
}

export const DEFAULT_PDF_SETTINGS: PdfSettings = {
  docNo: "",
  rev: "0",
  tanggal: "",
  periode: "",
  diperiksaLabel: "Diperiksa oleh",
  diperiksaJabatan: "Kabag FS Estate PG 1",
  diperiksaNama: "Himawan",
  menyetujuiLabel: "Menyetujui,",
  menyetujuiJabatan: "Kepala Bagian SDI",
  menyetujuiNama: "Abdul Haris Siregar",
};
