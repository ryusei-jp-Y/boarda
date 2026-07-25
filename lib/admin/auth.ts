import { NextRequest, NextResponse } from "next/server";
import type { BoardaCloudflareEnv } from "@/lib/cloudflare/env";

const ADMIN_COOKIE_NAME = "boarda_admin_session";
const ADMIN_SESSION_SECONDS = 8 * 60 * 60;
const encoder = new TextEncoder();

export function requireAdminConfig(env: BoardaCloudflareEnv) {
  const password = env.BOARDA_ADMIN_PASSWORD;
  const sessionSecret = env.BOARDA_ADMIN_SESSION_SECRET;
  if (!password || password.length < 16) {
    throw new Error("BOARDA_ADMIN_PASSWORD is not configured.");
  }
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error("BOARDA_ADMIN_SESSION_SECRET is not configured.");
  }
  return { password, sessionSecret };
}

export async function verifyAdminPassword(
  candidate: string,
  expected: string,
): Promise<boolean> {
  const [candidateDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(candidate)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return constantTimeEqual(
    new Uint8Array(candidateDigest),
    new Uint8Array(expectedDigest),
  );
}

export async function createAdminSessionToken(
  secret: string,
  nowMs = Date.now(),
): Promise<string> {
  const expiresAt = Math.floor(nowMs / 1000) + ADMIN_SESSION_SECONDS;
  const payload = String(expiresAt);
  return `${payload}.${await sign(payload, secret)}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined,
  secret: string,
  nowMs = Date.now(),
): Promise<boolean> {
  if (!token) return false;
  const [payload, signature, ...extra] = token.split(".");
  if (!payload || !signature || extra.length) return false;
  const expiresAt = Number(payload);
  const nowSeconds = Math.floor(nowMs / 1000);
  if (
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= nowSeconds ||
    expiresAt > nowSeconds + ADMIN_SESSION_SECONDS
  ) {
    return false;
  }
  const expected = await sign(payload, secret);
  return constantTimeEqual(encoder.encode(signature), encoder.encode(expected));
}

export async function hasValidAdminSession(
  request: NextRequest,
  env: BoardaCloudflareEnv,
): Promise<boolean> {
  const { sessionSecret } = requireAdminConfig(env);
  return verifyAdminSessionToken(
    request.cookies.get(ADMIN_COOKIE_NAME)?.value,
    sessionSecret,
  );
}

export function setAdminSessionCookie(
  response: NextResponse,
  token: string,
) {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  });
}

export function clearAdminSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

async function sign(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return encodeBase64Url(new Uint8Array(signature));
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}
