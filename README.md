# Page Xo

Free, browser-based PDF tools. Merge, split, compress, convert and edit PDFs without uploading files to a server.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · pdf-lib · PDF.js · Mammoth · jsPDF · docx · Tesseract.js

## Features

- **24 PDF tools** with real processing (no mock downloads). All run in the browser except Word → PDF, which uses LibreOffice on the server
- Premium SaaS-style UI with the Page Xo brand mark
- SEO: unique metadata, sitemap, robots.txt, JSON-LD, breadcrumbs
- 129 AdSense ad placements, 3-4 on every page (off until you connect AdSense in Admin → Ads)
- Admin dashboard (`/admin`) for tools, ads, SEO, homepage, blog and settings, saved site-wide on the server

## Getting started

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Checks

```bash
npm run typecheck
npm run lint
npm test            # integration tests against the real src/ modules (Node 22.18+)
npm test -- merge   # only test files whose name contains "merge"
```

The tests in `scripts/test-*.mjs` import the app's TypeScript sources directly (Node strips the types;
`scripts/ts-resolve.mjs` maps the `@/` alias). Tools that render pages need a browser canvas, so for
PDF → JPG and PDF → Word they cover the real helper functions rather than full rendering.

## Admin settings

Settings saved in `/admin` are stored in `data/admin-config.json` (override with `ADMIN_CONFIG_PATH`)
and apply to every visitor on their next page load. Deploy on a host with a persistent, writable disk
shared by all instances, or replace `src/lib/server/siteConfig.ts` with a database-backed store.
Production requires `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET`.

## Brand assets

Logo files live in `public/brand/` (mark + wordmark variants). The header uses the mark with the **Page Xo** wordmark text.

## Google AdSense

1. In **Admin → Ads**, enter your publisher ID (`ca-pub-…`) and save. The AdSense script then loads on every
   page and `/ads.txt` is published. Both are needed for Google to review the site.
2. In AdSense, create one responsive display ad unit and paste its `data-ad-slot` number as the
   **Default ad unit ID**.
3. After Google approves the site, switch **Show ads on the site** on. Every enabled placement (3-4 per page)
   then shows an ad.

Each placement can be switched off, given its own ad unit ID, or given custom ad code. The
**Preview placements** switch outlines every placement on the live site, only in your own browser.
Auto ads, if you want them, are turned on in the AdSense dashboard.
