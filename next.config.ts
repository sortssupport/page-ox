import type { NextConfig } from "next";

/**
 * Most PDF tools run entirely in the browser (pdf.js / pdf-lib).
 * Word → PDF is the exception: `/api/word-to-pdf` uses LibreOffice (local) or Gotenberg.
 *
 * pdf.js worker + static assets (cmaps, fonts, wasm) are copied from node_modules/pdfjs-dist to
 * /public by `scripts/copy-pdfjs-assets.mjs` (runs on postinstall) and loaded at runtime from
 * `/pdf.worker.min.mjs` and `/pdfjs/*` (see src/lib/pdf/loadPdf.ts).
 *
 * pdfjs-dist contains a Node-only `require("@napi-rs/canvas")` branch; we alias it to an empty
 * module for browser bundles so bundlers never try to resolve it.
 */
/**
 * Security headers for every response.
 *
 * The CSP only restricts things that are safe to lock down without knowing which third-party scripts
 * will run (plugins, <base> hijacking, framing, form targets). It deliberately has no script-src
 * allowlist: admin-pasted ad code, AdSense and the OCR language-data CDN load from origins that vary.
 * Add a script-src (ideally nonce-based, see the Next.js CSP guide) once the ad setup is final.
 */
const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=(), serial=(), hid=()" },
  // Ignored by browsers on plain-HTTP origins such as localhost.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  partialPrefetching: true,
  // pdfjs-dist v6 / pdf-lib / docx / jspdf / mammoth ship ESM+CJS builds that bundle fine.
  // Transpile the ESM-only ones so older syntax targets are handled consistently.
  transpilePackages: ["pdfjs-dist"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    resolveAlias: {
      "@napi-rs/canvas": { browser: "./src/lib/pdf/empty-module.ts" },
      canvas: { browser: "./src/lib/pdf/empty-module.ts" },
    },
  },
  // Used only when building with `next build --webpack`.
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve = config.resolve ?? {};
      config.resolve.alias = {
        ...(config.resolve.alias ?? {}),
        "@napi-rs/canvas": false,
        canvas: false,
      };
      config.resolve.fallback = {
        ...(config.resolve.fallback ?? {}),
        fs: false,
        path: false,
        zlib: false,
      };
    }
    return config;
  },
};

export default nextConfig;
