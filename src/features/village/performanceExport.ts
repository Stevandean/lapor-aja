// Cabang 4b: susun PDF laporan evaluasi kinerja lewat PdfBuilder (pdf-lib).
// Tata letak mengikuti template HTML versi Playwright sebelumnya: judul,
// 4 kotak statistik, tabel per seksi & per kategori, banner status data
// demo, lalu catatan waktu pembuatan.

import { PdfBuilder, type PdfTableColumn } from "@/src/lib/pdf";

type PerformanceSummary = {
  totalReports: number;
  onTimeReports: number;
  lateReports: number;
  onTimePercentage: number;
  avgResolutionHours: number;
};

type PerformanceGroupSummary = {
  id: string;
  name: string;
} & PerformanceSummary;

const GROUP_COLUMNS: PdfTableColumn[] = [
  { header: "Nama", width: 0.3 },
  { header: "Total", width: 0.1 },
  { header: "Tepat Waktu", width: 0.14 },
  { header: "Terlambat", width: 0.13 },
  { header: "% Tepat Waktu", width: 0.16 },
  { header: "Rata-rata Jam", width: 0.17 },
];

export async function buildPerformancePdf({
  periodLabel,
  includeDemo,
  summary,
  bySection,
  byCategory,
  generatedAt,
}: {
  periodLabel: string;
  includeDemo: boolean;
  summary: PerformanceSummary;
  bySection: PerformanceGroupSummary[];
  byCategory: PerformanceGroupSummary[];
  generatedAt: string;
}) {
  const pdf = await PdfBuilder.create({
    title: `Evaluasi Kinerja Penanganan Laporan - ${periodLabel}`,
    padding: 24,
  });

  pdf.text("Evaluasi Kinerja Penanganan Laporan", { size: 15, weight: "bold" });
  pdf.moveDown(3);
  pdf.text(`Periode: ${periodLabel}`, { size: 9.75, color: "#4b5563" });
  pdf.moveDown(15);

  pdf.statBoxes([
    { label: "Laporan Selesai", value: String(summary.totalReports) },
    {
      label: "Tepat Waktu",
      value: `${summary.onTimeReports} (${Math.round(summary.onTimePercentage)}%)`,
    },
    { label: "Terlambat", value: String(summary.lateReports) },
    { label: "Rata-rata Penyelesaian", value: `${summary.avgResolutionHours.toFixed(1)} jam` },
  ]);

  addGroupSection(pdf, "Performa per Seksi", bySection);
  addGroupSection(pdf, "Performa per Kategori", byCategory);

  pdf.moveDown(15);
  pdf.banner(
    includeDemo
      ? "Angka di atas TERMASUK data contoh (demo) yang dipakai untuk keperluan pengujian/demonstrasi sistem."
      : "Angka di atas TIDAK termasuk data contoh (demo) — murni laporan sungguhan.",
    includeDemo
      ? { background: "#fef3c7", color: "#92400e" }
      : { background: "#f3f4f6", color: "#4b5563" }
  );

  pdf.moveDown(18);
  pdf.text(`Dibuat otomatis oleh sistem Lapor Aja pada ${generatedAt}.`, {
    size: 7.5,
    color: "#9ca3af",
  });

  return pdf.save();
}

function addGroupSection(pdf: PdfBuilder, title: string, groups: PerformanceGroupSummary[]) {
  pdf.moveDown(18);
  // Judul seksi ikut pindah halaman bersama awal tabelnya.
  pdf.ensureSpace(60);
  pdf.text(title, { size: 11.25, weight: "bold" });
  pdf.moveDown(6);

  if (groups.length === 0) {
    pdf.text("Belum ada data laporan selesai pada periode ini.", {
      size: 9.75,
      color: "#6b7280",
    });
    return;
  }

  pdf.table(
    GROUP_COLUMNS,
    groups.map((group) => [
      group.name,
      String(group.totalReports),
      String(group.onTimeReports),
      String(group.lateReports),
      `${Math.round(group.onTimePercentage)}%`,
      `${group.avgResolutionHours.toFixed(1)} jam`,
    ])
  );
}
