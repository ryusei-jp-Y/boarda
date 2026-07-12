import { createHmac } from "node:crypto";

export function hashAnonymousId(anonymousId: string): string {
  const secret = process.env.ANONYMOUS_ID_HASH_SECRET;

  if (!secret) {
    throw new Error("ANONYMOUS_ID_HASH_SECRET is not configured.");
  }

  return createHmac("sha256", secret).update(anonymousId).digest("hex");
}
