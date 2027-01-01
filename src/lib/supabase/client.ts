"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";
import type { Database } from "./database.types";

export function createSupabaseBrowserClient() {
  const config = getSupabaseEnv();
  if (!config) {
    throw new Error("Supabase is not configured for this environment.");
  }

  return createBrowserClient<Database>(config.url, config.publishableKey);
}
