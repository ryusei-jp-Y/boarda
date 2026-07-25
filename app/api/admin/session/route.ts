import { NextRequest, NextResponse } from "next/server";
import {
  clearAdminSessionCookie,
  createAdminSessionToken,
  hasValidAdminSession,
  requireAdminConfig,
  setAdminSessionCookie,
  verifyAdminPassword,
} from "@/lib/admin/auth";
import { acceptsSameOrigin, readSmallJson } from "@/lib/api/request";
import { getBoardaCloudflareEnv } from "@/lib/cloudflare/env";

export async function GET(request: NextRequest) {
  try {
    const env = await getBoardaCloudflareEnv();
    return respond({ authenticated: await hasValidAdminSession(request, env) });
  } catch {
    return respond(
      { authenticated: false, message: "管理者機能が設定されていません" },
      500,
    );
  }
}

export async function POST(request: NextRequest) {
  if (!acceptsSameOrigin(request)) {
    return respond({ authenticated: false, message: "ログインできませんでした" }, 400);
  }

  try {
    const env = await getBoardaCloudflareEnv();
    const { password, sessionSecret } = requireAdminConfig(env);
    let body: { password?: unknown };
    try {
      body = (await readSmallJson(request)) as { password?: unknown };
    } catch {
      body = {};
    }
    const candidate = typeof body.password === "string" ? body.password : "";
    if (candidate.length > 256 || !(await verifyAdminPassword(candidate, password))) {
      return respond(
        { authenticated: false, message: "パスワードが正しくありません" },
        401,
      );
    }

    const response = respond({ authenticated: true });
    setAdminSessionCookie(
      response,
      await createAdminSessionToken(sessionSecret),
    );
    return response;
  } catch {
    return respond(
      { authenticated: false, message: "管理者機能が設定されていません" },
      500,
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!acceptsSameOrigin(request)) {
    return respond({ authenticated: false, message: "ログアウトできませんでした" }, 400);
  }
  const response = respond({ authenticated: false });
  clearAdminSessionCookie(response);
  return response;
}

function respond(payload: { authenticated: boolean; message?: string }, status = 200) {
  const response = NextResponse.json(payload, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
