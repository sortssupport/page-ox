import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteConfig.name} - Free Online PDF Tools`,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1d6feb",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { src: siteConfig.logo.icon192, sizes: "192x192", type: "image/png" },
      { src: siteConfig.logo.icon512, sizes: "512x512", type: "image/png" },
      { src: siteConfig.logo.appleTouch, sizes: "180x180", type: "image/png" },
    ],
  };
}
