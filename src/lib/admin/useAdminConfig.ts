"use client";

import { useSyncExternalStore } from "react";
import { getAdminConfig, getServerAdminConfig, subscribeAdminConfig } from "./store";
import type { AdminConfig } from "./types";

/** Live admin config from localStorage (defaults on the server / first render). */
export function useAdminConfig(): AdminConfig {
  return useSyncExternalStore(subscribeAdminConfig, getAdminConfig, getServerAdminConfig);
}
