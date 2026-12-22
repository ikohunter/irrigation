export type PortalMenuStatus =
  | "Operasional"
  | "Monitoring"
  | "Inventaris"
  | "Peringatan"
  | "Biaya"
  | "Inspeksi"
  | "Dalam Pembuatan";

export interface PortalMenuItem {
  id: string;
  title: string;
  systemName: string;
  description: string;
  href: string;
  iconName:
    | "Droplets"
    | "Fuel"
    | "Package"
    | "AlertTriangle"
    | "Wallet"
    | "ClipboardCheck";
  status: PortalMenuStatus;
  isActive: boolean;
  buttonLabel: string;
}

export const PORTAL_MENUS: PortalMenuItem[] = [
  {
    id: "realisasi-irigasi",
    title: "Realisasi Irigasi",
    systemName: "Sistem Realisasi Irigasi",
    description:
      "Sistem untuk mengelola dan memantau realisasi kegiatan irigasi berdasarkan wilayah, unit, dan periode operasional.",
    href: "/dashboard/realisasi-irigasi",
    iconName: "Droplets",
    status: "Operasional",
    isActive: true,
    buttonLabel: "Buka Menu Realisasi Irigasi",
  },
  {
    id: "monitoring-solar",
    title: "Monitoring Solar",
    systemName: "Sistem Monitoring Solar",
    description:
      "Sistem untuk melakukan pencatatan, pengawasan, dan evaluasi penggunaan bahan bakar solar pada kegiatan operasional irigasi.",
    href: "/dashboard/monitoring-solar",
    iconName: "Fuel",
    status: "Monitoring",
    isActive: true,
    buttonLabel: "Buka Menu Monitoring Solar",
  },
  {
    id: "inventarisasi",
    title: "Inventarisasi Unit",
    systemName: "Sistem Inventarisasi Unit Irigasi",
    description:
      "Pengelolaan dan pemantauan data inventaris unit irigasi, identitas aset, lokasi, serah terima, moving pipa, serta kondisi unit.",
    href: "/dashboard/inventarisasi",
    iconName: "Package",
    status: "Inventaris",
    isActive: true,
    buttonLabel: "Buka Menu Inventarisasi Unit",
  },
  {
    id: "early-warning",
    title: "Early Warning Unit",
    systemName: "Sistem Peringatan Dini Unit Irigasi",
    description:
      "Pemantauan kondisi unit irigasi dan informasi peringatan dini untuk mendukung tindakan lanjutan operasional.",
    href: "/dashboard/early-warning",
    iconName: "AlertTriangle",
    status: "Peringatan",
    isActive: true,
    buttonLabel: "Buka Menu Early Warning Unit",
  },
  {
    id: "summary-cost",
    title: "Summary Cost",
    systemName: "Ringkasan Biaya Operasional Irigasi",
    description:
      "Ringkasan dan pemantauan biaya operasional irigasi sebagai bahan evaluasi dan pengendalian biaya.",
    href: "/dashboard/summary-cost",
    iconName: "Wallet",
    status: "Biaya",
    isActive: true,
    buttonLabel: "Buka Menu Summary Cost",
  },
  {
    id: "inspeksi-irigasi",
    title: "Portal Inspeksi Irigasi",
    systemName: "Sistem Inspeksi Irigasi",
    description:
      "Portal untuk melakukan inspeksi, pemeriksaan, kalibrasi, dan evaluasi kondisi unit serta fasilitas pendukung irigasi.",
    href: "/dashboard/inspeksi-irigasi",
    iconName: "ClipboardCheck",
    status: "Inspeksi",
    isActive: true,
    buttonLabel: "Buka Portal Inspeksi Irigasi",
  },
];
