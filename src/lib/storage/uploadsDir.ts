import path from "node:path";

// Folder tempat semua file upload disimpan (foto laporan, verifikasi,
// progres, swadaya, avatar, PDF surat). Bawaannya `public/uploads`.
//
// Di hosting yang mengganti isi folder aplikasi saat redeploy (mis. Hostinger
// Node.js Web App), set env `UPLOADS_DIR` ke folder di luar folder aplikasi
// supaya file warga tidak ikut hilang. URL publiknya tetap `/uploads/...` —
// disajikan oleh `src/app/uploads/[...path]/route.ts`.
export const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "public", "uploads");
