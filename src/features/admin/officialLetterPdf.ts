import fs from "node:fs/promises";
import path from "node:path";
import { PdfBuilder } from "@/src/lib/pdf";
import { UPLOADS_DIR } from "@/src/lib/storage/uploadsDir";

const UPLOADS_ROOT = path.join(UPLOADS_DIR, "letters");

const TEXT_COLOR = "#0f172a";
const BODY_SIZE = 9.75;
const SIGNATURE_WIDTH = 195;

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

// Tata letak mengikuti kop-surat yang sama dengan halaman pratinjau
// (`admin/letters/[letterId]/page.tsx`) supaya PDF yang diunduh terlihat
// sama dengan yang dilihat admin di layar sebelum diunduh.
async function buildOfficialLetterPdf({
  letterNumber,
  subject,
  body,
  generatedAt,
}: {
  letterNumber: string | null;
  subject: string;
  body: string;
  generatedAt: Date;
}) {
  const pdf = await PdfBuilder.create({
    title: subject,
    family: "serif",
    padding: 18,
  });

  pdf.text("PEMERINTAH DESA", { size: 12, weight: "bold", align: "center", color: TEXT_COLOR });
  pdf.text("Sistem Lapor Aja - Sistem Pelaporan Desa", {
    size: 9,
    align: "center",
    color: TEXT_COLOR,
  });
  pdf.text("Surat Permohonan Tindak Lanjut Laporan Masyarakat", {
    size: 8.25,
    align: "center",
    color: "#475569",
  });
  pdf.moveDown(12);
  pdf.rule({ thickness: 1.5, color: TEXT_COLOR });

  pdf.moveDown(21);
  pdf.fieldRows(
    [
      ["Nomor", letterNumber ?? "-"],
      ["Perihal", subject],
    ],
    { size: BODY_SIZE }
  );

  pdf.moveDown(21);
  pdf.text(body, { size: BODY_SIZE, lineHeight: 1.7, color: TEXT_COLOR });

  // Blok tanda tangan rata kanan dan tidak boleh terpotong antarhalaman.
  const signature = { indent: pdf.contentWidth - SIGNATURE_WIDTH, width: SIGNATURE_WIDTH };
  const signatureLine = { ...signature, size: BODY_SIZE, align: "center" as const, color: TEXT_COLOR, lineHeight: 1.7 };

  pdf.moveDown(36);
  pdf.ensureSpace(BODY_SIZE * 1.7 * 3 + 72);
  pdf.text(formatDate(generatedAt), signatureLine);
  pdf.text("Pemerintah Desa", signatureLine);
  pdf.moveDown(72);
  pdf.text("Kepala Desa", { ...signatureLine, weight: "bold", underline: true });

  return pdf.save();
}

// Generate PDF dari isi surat lalu simpan ke disk, mengikuti pola yang
// sama seperti 5 lokasi upload lain di proyek ini
// (`public/uploads/<kategori>/<id>/<uuid>.<ext>`). Mengembalikan path
// publik (mis. `/uploads/letters/<letterId>/<uuid>.pdf`) untuk diisi ke
// KEDUA kolom `pdf_url` dan `file_path` (konvensi yang sama dipakai
// `ReportPhoto.filePath`/`photoUrl` — dua kolom, satu nilai).
export async function generateOfficialLetterPdf({
  letterId,
  letterNumber,
  subject,
  body,
}: {
  letterId: string;
  letterNumber: string | null;
  subject: string;
  body: string;
}): Promise<string> {
  const pdfBytes = await buildOfficialLetterPdf({
    letterNumber,
    subject,
    body,
    generatedAt: new Date(),
  });

  const dir = path.join(UPLOADS_ROOT, letterId);
  await fs.mkdir(dir, { recursive: true });

  const fileName = `${crypto.randomUUID()}.pdf`;
  const filePath = `/uploads/letters/${letterId}/${fileName}`;

  await fs.writeFile(path.join(dir, fileName), pdfBytes);

  return filePath;
}
