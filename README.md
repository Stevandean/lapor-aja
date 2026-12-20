This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## PDF generation: pdf-lib (no browser)

Both PDFs in this app — the performance report export
(`src/app/api/exports/performance/pdf/route.ts`) and official letters
(`src/features/admin/officialLetterPdf.ts`) — are built with
[`pdf-lib`](https://pdf-lib.js.org) through the shared `PdfBuilder` in
`src/lib/pdf.ts`.

These used to be rendered from HTML with Playwright's headless Chromium.
That was replaced because the production target, Hostinger Business Web
Hosting, cannot run a browser: there is no way to install Chromium or its
OS libraries, and Node.js apps are stopped when idle. `pdf-lib` is pure
JavaScript with no native binaries or font files, so it runs anywhere Node
does.

Things to know when editing the templates:

- Layout is built in code (text, tables, stat boxes, banners), not HTML/CSS.
  Sizes are in PDF points (1 CSS px ≈ 0.75 pt).
- Only the standard PDF fonts (Helvetica, Times) are used, which cover
  Latin/WinAnsi characters only. `PdfBuilder` strips emoji and replaces other
  unsupported characters with `?` so user-entered text can never crash
  generation. Supporting other scripts would require embedding a TTF font via
  `@pdf-lib/fontkit`.

## Uploaded files

All user uploads (report/verification/progress/swadaya photos, avatars,
letter PDFs) are written under `UPLOADS_DIR` (default `public/uploads`) and
served at `/uploads/...` by `src/app/uploads/[...path]/route.ts`. The route
is required: `next start` only serves `public/` files that existed at build
time, so anything uploaded afterwards would 404 without it.

On hosts that replace the app folder on redeploy, set `UPLOADS_DIR` to an
absolute path outside the app folder so uploads survive deployments.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
