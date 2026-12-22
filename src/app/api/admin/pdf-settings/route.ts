import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { z } from "zod";
import { requireAdmin, logActivity } from "@/lib/rbac";
import { DEFAULT_PDF_SETTINGS, type PdfSettings } from "@/lib/pdf-settings";

const SETTINGS_DIR = path.join(process.cwd(), "data");
const SETTINGS_FILE = path.join(SETTINGS_DIR, "pdf-settings.json");

const pdfSettingsSchema = z.object({
  docNo: z.string().max(80).default(""),
  rev: z.string().max(30).default("0"),
  tanggal: z.string().max(60).default(""),
  periode: z.string().max(60).default(""),
  diperiksaLabel: z.string().max(80).default("Diperiksa oleh"),
  diperiksaJabatan: z.string().max(100).default("Kabag FS Estate PG 1"),
  diperiksaNama: z.string().max(100).default("Himawan"),
  menyetujuiLabel: z.string().max(80).default("Menyetujui,"),
  menyetujuiJabatan: z.string().max(100).default("Kepala Bagian SDI"),
  menyetujuiNama: z.string().max(100).default("Abdul Haris Siregar"),
});

async function readSettings(): Promise<PdfSettings> {
  try {
    const raw = await fs.readFile(SETTINGS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PDF_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_PDF_SETTINGS;
  }
}

export async function GET() {
  const data = await readSettings();
  return NextResponse.json({ data });
}

export async function PUT(req: NextRequest) {
  const { user, errorResponse } = await requireAdmin();
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  const parsed = pdfSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Pengaturan PDF tidak valid.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  await fs.mkdir(SETTINGS_DIR, { recursive: true });
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(parsed.data, null, 2), "utf8");

  await logActivity({
    userId: user.id,
    action: "UPDATE",
    module: "Pengaturan PDF",
    entityId: 1,
    details: `Memperbarui pengaturan kop & TTD PDF (No Doc: ${parsed.data.docNo || "-"}, Rev: ${parsed.data.rev || "-"})`,
  });

  return NextResponse.json({ data: parsed.data });
}
