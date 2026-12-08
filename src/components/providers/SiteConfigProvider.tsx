"use client";

import { createContext, useContext, type ReactNode } from "react";
import { toPublicSiteConfig, type PublicSiteConfig } from "@/lib/admin/config";
import { DEFAULT_ADMIN_CONFIG } from "@/lib/admin/defaults";

const SiteConfigContext = createContext<PublicSiteConfig>(toPublicSiteConfig(DEFAULT_ADMIN_CONFIG));

/**
 * Provides build-time tool defaults to Client Components so they agree with the static markup.
 */
export function SiteConfigProvider({ value, children }: { value: PublicSiteConfig; children: ReactNode }) {
  return <SiteConfigContext.Provider value={value}>{children}</SiteConfigContext.Provider>;
}

export function usePublicSiteConfig(): PublicSiteConfig {
  return useContext(SiteConfigContext);
}
