import { NextRequest, NextResponse } from "next/server";
import { getBoardPayload } from "@/lib/board/server";
import type { ApiErrorResponse } from "@/lib/board/types";
import {
  getOrCreateAnonymousId,
  setAnonymousIdCookie,
} from "@/lib/anonymous-user/cookies";
import { hashAnonymousId } from "@/lib/anonymous-user/hash";
import {
  getBoardaCloudflareEnv,
  isMissingCloudflareConfig,
} from "@/lib/cloudflare/env";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const anonymousCookie = getOrCreateAnonymousId(request);
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();

  try {
    const env = await getBoardaCloudflareEnv();
    const editorKey = await hashAnonymousId(
      anonymousCookie.id,
      env.ANONYMOUS_ID_HASH_SECRET,
    );
    const payload = await getBoardPayload(env.DB, editorKey);
    const response = NextResponse.json(payload);
    setAnonymousIdCookie(response, anonymousCookie.id);
    console.info("Boarda request", {
      requestId,
      route: "/api/board",
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return response;
  } catch (error) {
    const configurationError = isMissingCloudflareConfig(error);
    console.error("Boarda request failed", {
      requestId,
      route: "/api/board",
      status: 500,
      durationMs: Date.now() - startedAt,
      classification: configurationError ? "configuration" : "storage",
    });
    const response = NextResponse.json<ApiErrorResponse>(
      {
        success: false,
        code: configurationError ? "CONFIGURATION_ERROR" : "STORAGE_UNAVAILABLE",
        message: "投稿を読み込めませんでした",
      },
      { status: configurationError ? 500 : 503 },
    );
    setAnonymousIdCookie(response, anonymousCookie.id);
    return response;
  }
}
