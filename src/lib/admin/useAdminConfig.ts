"use client";

import { useSyncExternalStore } from "react";
import {
  getAdminConfig,
  getAdminConfigState,
  getServerAdminConfig,
  getServerAdminConfigState,
  subscribeAdminConfig,
  type AdminConfigState,
} from "./store";
import type { AdminConfig } from "./types";

/** Site-wide admin config as loaded from the server (defaults until loaded). */
export function useAdminConfig(): AdminConfig {
  return useSyncExternalStore(subscribeAdminConfig, getAdminConfig, getServerAdminConfig);
}

/** Loading / ready / error state of the admin config. */
export function useAdminConfigState(): AdminConfigState {
  return useSyncExternalStore(subscribeAdminConfig, getAdminConfigState, getServerAdminConfigState);
}
