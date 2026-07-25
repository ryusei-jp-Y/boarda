import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateAnonymousId,
  setAnonymousIdCookie,
} from "@/lib/anonymous-user/cookies";
import { hashAnonymousId } from "@/lib/anonymous-user/hash";
import { acceptsSameOrigin, readSmallJson } from "@/lib/api/request";
import type { PostRow, ReportPostResponse } from "@/lib/board/types";
import { validateReportReason } from "@/lib/board/validation";
import {
  getBoardaCloudflareEnv,
  isMissingCloudflareConfig,
} from "@/lib/cloudflare/env";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ postId: string }> },
) {
  const anonymousCookie = getOrCreateAnonymousId(request);
  const respond = (payload: ReportPostResponse, status = 200) => {
    const response = NextResponse.json<ReportPostResponse>(payload, { status });
    setAnonymousIdCookie(response, anonymousCookie.id);
    return response;
  };

  if (!acceptsSameOrigin(request)) {
    return respond(
      {
        success: false,
        code: "VALIDATION_ERROR",
        message: "通報を送信できませんでした",
      },
      400,
    );
  }

  try {
    const env = await getBoardaCloudflareEnv();
    const editorKey = await hashAnonymousId(
      anonymousCookie.id,
      env.ANONYMOUS_ID_HASH_SECRET,
    );
    const { postId } = await context.params;
    let body: { reason?: unknown };
    try {
      body = (await readSmallJson(request)) as { reason?: unknown };
    } catch {
      return respond(
        {
          success: false,
          code: "VALIDATION_ERROR",
          message: "通報内容を確認してください",
        },
        400,
      );
    }
    if (!validateReportReason(body.reason)) {
      return respond(
        {
          success: false,
          code: "VALIDATION_ERROR",
          message: "通報理由を選択してください",
          fieldErrors: { reason: ["通報理由を選択してください"] },
        },
        400,
      );
    }

    const post = await env.DB.prepare(
      "select id, editor_key from posts where id = ?1",
    )
      .bind(postId)
      .first<Pick<PostRow, "id" | "editor_key">>();
    if (!post) {
      return respond(
        {
          success: false,
          code: "POST_NOT_FOUND",
          message: "投稿は削除されました",
        },
        404,
      );
    }
    if (post.editor_key === editorKey) {
      return respond(
        {
          success: false,
          code: "SELF_REPORT_NOT_ALLOWED",
          message: "自分の投稿は通報できません",
        },
        403,
      );
    }

    const result = await env.DB.prepare(
      `insert or ignore into post_reports (
        post_id, reporter_key, reason, created_at
      ) values (?1, ?2, ?3, ?4)`,
    )
      .bind(postId, editorKey, body.reason, new Date().toISOString())
      .run();

    return respond({
      success: true,
      alreadyReported: (result.meta.changes ?? 0) === 0,
    });
  } catch (error) {
    const configurationError = isMissingCloudflareConfig(error);
    console.error("Boarda report failed", {
      route: "/api/posts/[postId]/reports",
      classification: configurationError ? "configuration" : "storage",
    });
    return respond(
      {
        success: false,
        code: configurationError ? "CONFIGURATION_ERROR" : "STORAGE_UNAVAILABLE",
        message: "通報できませんでした。もう一度お試しください",
      },
      configurationError ? 500 : 503,
    );
  }
}
