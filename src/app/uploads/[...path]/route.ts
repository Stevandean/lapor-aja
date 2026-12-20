import fs from "node:fs/promises";
import path from "node:path";
import { UPLOADS_DIR } from "@/src/lib/storage/uploadsDir";

// Menyajikan file upload dari disk. Dibutuhkan karena `next start` hanya
// menyajikan isi `public/` yang sudah ada saat build — foto yang diunggah
// setelah aplikasi berjalan akan 404 tanpa route ini. File yang memang sudah
// ada di `public/uploads` saat build tetap dilayani langsung oleh Next.js.

// Hanya tipe yang memang dihasilkan aplikasi yang disajikan inline. Ekstensi
// file berasal dari nama file kiriman pengguna, jadi tipe lain (mis. .html,
// .svg) dipaksa jadi unduhan supaya tidak bisa dipakai untuk XSS.
const INLINE_CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const filePath = path.resolve(UPLOADS_DIR, ...segments);

  // Tolak path traversal (`../`) keluar dari folder upload.
  if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
    return new Response("Not found", { status: 404 });
  }

  let data: Buffer;
  try {
    data = await fs.readFile(filePath);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const contentType = INLINE_CONTENT_TYPES[path.extname(filePath).toLowerCase()];

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      // Nama file selalu UUID baru, jadi isinya tidak pernah berubah.
      "Cache-Control": "public, max-age=31536000, immutable",
      ...(contentType ? {} : { "Content-Disposition": "attachment" }),
    },
  });
}
