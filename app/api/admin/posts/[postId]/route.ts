import { NextRequest, NextResponse } from "next/server";
import { hasValidAdminSession } from "@/lib/admin/auth";
import { isPostId, summarizeReasons } from "@/lib/admin/moderation";
import { acceptsSameOrigin } from "@/lib/api/request";
import type { AdminDeletePostResponse, PostRow } from "@/lib/board/types";
import { getBoardaCloudflareEnv } from "@/lib/cloudflare/env";

type ModerationPostRow = Pick<PostRow, "id" | "editor_key"> & {
  reason_summary: string | null;
};

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ postId: string }> },
) {
  if (!acceptsSameOrigin(request)) {
    return respond(
      { success: false, code: "VALIDATION_ERROR", message: "削除できませんでした" },
      400,
    );
  }

  try {
    const env = await getBoardaCloudflareEnv();
    if (!(await hasValidAdminSession(request, env))) {
      return respond(
        { success: false, code: "ADMIN_UNAUTHORIZED", message: "管理者ログインが必要です" },
        401,
      );
    }

    const { postId } = await context.params;
    if (!isPostId(postId)) {
      return respond(
        { success: false, code: "VALIDATION_ERROR", message: "投稿を確認できませんでした" },
        400,
      );
    }

    const post = await env.DB.prepare(
      `select p.id, p.editor_key, group_concat(r.reason, ',') as reason_summary
       from posts p
       left join post_reports r on r.post_id = p.id
       where p.id = ?1
       group by p.id, p.editor_key`,
    )
      .bind(postId)
      .first<ModerationPostRow>();
    if (!post) {
      return respond(
        { success: false, code: "POST_NOT_FOUND", message: "投稿はすでに削除されています" },
        404,
      );
    }

    const now = new Date();
    const deletedAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const windowStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const blockedUntil = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const reasonSummary = summarizeReasons(post.reason_summary);

    await env.DB.batch([
      env.DB
        .prepare(
          `insert into moderation_events (
            original_post_id, editor_key, reason_summary, deleted_at, expires_at
          ) values (?1, ?2, ?3, ?4, ?5)`,
        )
        .bind(post.id, post.editor_key, reasonSummary, deletedAt, expiresAt),
      env.DB
        .prepare(
          `insert into posting_blocks (
            editor_key, blocked_until, created_at, updated_at
          )
          select ?1, ?2, ?3, ?3
          where (
            select count(*) from moderation_events
            where editor_key = ?1 and deleted_at >= ?4
          ) >= 3
          on conflict(editor_key) do update set
            blocked_until = case
              when excluded.blocked_until > posting_blocks.blocked_until
                then excluded.blocked_until
              else posting_blocks.blocked_until
            end,
            updated_at = excluded.updated_at`,
        )
        .bind(post.editor_key, blockedUntil, deletedAt, windowStart),
      env.DB.prepare("delete from post_reports where post_id = ?1").bind(post.id),
      env.DB.prepare("delete from posts where id = ?1").bind(post.id),
    ]);

    return respond({ success: true, postId: post.id });
  } catch (error) {
    console.error("Boarda administrator deletion failed", {
      route: "/api/admin/posts/[postId]",
      classification: "storage_or_configuration",
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return respond(
      { success: false, code: "STORAGE_UNAVAILABLE", message: "削除できませんでした" },
      503,
    );
  }
}

function respond(payload: AdminDeletePostResponse, status = 200) {
  const response = NextResponse.json<AdminDeletePostResponse>(payload, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
