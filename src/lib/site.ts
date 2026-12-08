export const siteConfig = {
  name: "Page Xo",
  brand: "PAGE XO",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://pageox.sortstoolstack.in",
  description:
    "Free online PDF tools that run in your browser. Merge, split, compress, rotate, convert and edit PDF files privately, without uploading them.",
  tagline: "Every PDF tool you need, right in your browser.",
  contactEmail: "sortsupport@gmail.com",
  companyName: "Sorts Tool Stack",
  companyUrl: "https://sortstoolstack.in/",
  keywords: [
    "pdf tools",
    "free pdf tools",
    "pdf tools online",
    "page xo",
    "pagexo",
    "merge pdf",
    "split pdf",
    "compress pdf",
    "pdf to jpg",
    "pdf to png",
    "jpg to pdf",
    "png to pdf",
    "word to pdf",
    "pdf to word",
    "free pdf editor",
  ],
  twitterHandle: "@pagexo",
  locale: "en_US",
  logo: {
    mark: "/brand/logo-mark.png",
    markDark: "/brand/logo-mark-dark.png",
    wordmark: "/brand/logo-wordmark-light-header.png",
    wordmarkDark: "/brand/logo-wordmark-header.png",
    icon192: "/icon-192.png",
    icon512: "/icon-512.png",
    appleTouch: "/apple-touch-icon.png",
  },
} as const;

export type SiteConfig = typeof siteConfig;

/** Build an absolute URL for a path on this site. */
export function absoluteUrl(path = "/"): string {
  const base = siteConfig.url.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
