/// <reference types="@cloudflare/workers-types" />

declare global {
  interface CloudflareEnv {
    DB: D1Database;
    ANONYMOUS_ID_HASH_SECRET?: string;
    BOARDA_ADMIN_PASSWORD?: string;
    BOARDA_ADMIN_SESSION_SECRET?: string;
    BOARDA_NG_WORDS?: string;
  }
}

export {};
