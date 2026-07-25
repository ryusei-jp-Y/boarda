import { getCloudflareContext } from "@opennextjs/cloudflare";

export type BoardaCloudflareEnv = CloudflareEnv & {
  DB: D1Database;
  ANONYMOUS_ID_HASH_SECRET?: string;
  BOARDA_ADMIN_PASSWORD?: string;
  BOARDA_ADMIN_SESSION_SECRET?: string;
  BOARDA_NG_WORDS?: string;
};

export async function getBoardaCloudflareEnv(): Promise<BoardaCloudflareEnv> {
  const { env } = await getCloudflareContext({ async: true });

  if (!env.DB) {
    throw new Error("Cloudflare D1 binding DB is not configured.");
  }

  return env as BoardaCloudflareEnv;
}

export function isMissingCloudflareConfig(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message === "Cloudflare D1 binding DB is not configured." ||
      error.message === "ANONYMOUS_ID_HASH_SECRET is not configured." ||
      error.message === "BOARDA_ADMIN_PASSWORD is not configured." ||
      error.message === "BOARDA_ADMIN_SESSION_SECRET is not configured.")
  );
}
