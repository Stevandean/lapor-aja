// Dijalankan otomatis oleh `npm run build` sebelum `next build`.
//
// Hostinger hanya bisa memilih build command dari script package.json, jadi
// migrasi database tidak bisa ditulis langsung di pengaturan build. Skrip ini
// menjalankan `prisma migrate deploy` HANYA kalau env
// PRISMA_MIGRATE_ON_BUILD=true — env itu cukup dipasang di hosting. Di
// laptop developer env ini tidak ada, jadi `npm run build` tidak menyentuh
// database sama sekali.

import { execSync } from "node:child_process";

if (process.env.PRISMA_MIGRATE_ON_BUILD !== "true") {
  console.log("[migrate] PRISMA_MIGRATE_ON_BUILD bukan \"true\" — migrasi database dilewati.");
  process.exit(0);
}

if (!process.env.DATABASE_URL) {
  console.error("[migrate] PRISMA_MIGRATE_ON_BUILD=true tapi DATABASE_URL belum diisi.");
  process.exit(1);
}

console.log("[migrate] Menjalankan prisma migrate deploy...");
execSync("npx prisma migrate deploy", { stdio: "inherit" });
