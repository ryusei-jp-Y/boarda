const encoder = new TextEncoder();

export async function hashAnonymousId(
  anonymousId: string,
  secret: string | undefined,
): Promise<string> {
  if (!secret) {
    throw new Error("ANONYMOUS_ID_HASH_SECRET is not configured.");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(anonymousId),
  );

  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
