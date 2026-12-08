# PageOx

PageOx is a static-exported Next.js site with browser-based PDF and document tools. Uploaded files are processed on the visitor's device and are never sent to a conversion server.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · pdf-lib · PDF.js · Mammoth · jsPDF · docx · Tesseract.js

## Features

- 24 PDF, Word and image tools with client-side processing
- DOCX → PDF rendering with Mammoth and jsPDF in the browser
- SEO metadata, canonical URLs, sitemap, robots.txt and JSON-LD
- Cloudflare Pages security headers and a static AdSense `ads.txt`
- No API routes, admin server, database, or document uploads

## Local development

Use Node.js 22.18 or newer:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build and checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm run build` writes the complete static site to `out/`. Deploy the contents of that folder to Cloudflare Pages with `out` as the build output directory. The repository includes `public/_headers`, `public/ads.txt`, and static sitemap and robots routes.

## Build-time configuration

Set `NEXT_PUBLIC_SITE_URL` to `https://pageox.sortstoolstack.in` for canonical and sitemap URLs. AdSense configuration is optional and is embedded at build time:

- `NEXT_PUBLIC_ADSENSE_CLIENT_ID` (preferred) or `NEXT_PUBLIC_ADSENSE_CLIENT` (fallback)
- `NEXT_PUBLIC_ADSENSE_SLOT_TOP`
- `NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR`
- `NEXT_PUBLIC_ADSENSE_SLOT_BELOW`

Publisher and ad unit IDs must be valid. Placements without the required IDs render nothing. Update `public/ads.txt` with the publisher's actual authorized seller line before enabling AdSense.

## Browser conversion notes

The Word-to-PDF tool uses Mammoth to extract DOCX structure and embedded images, then jsPDF to render the result. It supports text, headings, lists, tables, and images, but may not exactly reproduce complicated layouts, fonts, or page breaks. Legacy `.doc` files must be saved as `.docx`.

The tests in `scripts/test-*.mjs` import the app's TypeScript sources directly using Node's type-stripping support and `scripts/register-ts.mjs`.

## Brand assets

Logo files live in `public/brand/` (mark and wordmark variants). The header uses the mark with the **PageOx** wordmark text.
