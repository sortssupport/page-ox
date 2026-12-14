import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  // pdf.js worker + static assets are copied from pdfjs-dist into /public during postinstall.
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
