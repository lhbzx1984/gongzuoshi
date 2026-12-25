"use client";

import { createBrowserClient } from "@supabase/ssr";
import { isSupabaseConfigured } from "./config";

let client: ReturnType<typeof createBrowserClient> | undefined;

/** 浏览器端 Supabase 客户端（单例） */
export function createClient() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase 环境变量未配置，请先完成 .env.local 设置");
  }
  client ??= createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  return client;
}
