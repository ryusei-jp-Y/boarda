import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ANONYMOUS_COOKIE_NAME } from "@/lib/board/constants";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type AnonymousCookie = {
  id: string;
  shouldSetCookie: boolean;
};

export function getOrCreateAnonymousId(request: NextRequest): AnonymousCookie {
  const existing = request.cookies.get(ANONYMOUS_COOKIE_NAME)?.value;

  if (existing && UUID_PATTERN.test(existing)) {
    return {
      id: existing,
      shouldSetCookie: false,
    };
  }

  return {
    id: randomUUID(),
    shouldSetCookie: true,
  };
}

export function setAnonymousIdCookie(response: NextResponse, anonymousId: string) {
  response.cookies.set({
    name: ANONYMOUS_COOKIE_NAME,
    value: anonymousId,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}
