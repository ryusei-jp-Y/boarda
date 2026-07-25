import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateAnonymousId,
  setAnonymousIdCookie,
} from "@/lib/anonymous-user/cookies";
import { hashAnonymousId } from "@/lib/anonymous-user/hash";
import { acceptsSameOrigin, readSmallJson } from "@/lib/api/request";
import { BOARD_DIMENSIONS, BOARD_LIMITS } from "@/lib/board/constants";
import { createPostingPermission, mapPostRow } from "@/lib/board/format";
import { derivePaperColor, derivePaperSize } from "@/lib/board/presentation";
import { postSelectSql } from "@/lib/board/server";
import type {
  ApiErrorResponse,
  CooldownRow,
  CreatePostResponse,
  PostingBlockRow,
  PostRow,
} from "@/lib/board/types";
import {
  getConfiguredNgWords,
  hasFieldErrors,
  normalizePostInput,
  validatePostInput,
} from "@/lib/board/validation";
import {
  getBoardaCloudflareEnv,
  isMissingCloudflareConfig,
} from "@/lib/cloudflare/env";

export async function POST(request: NextRequest) {
  const anonymousCookie = getOrCreateAnonymousId(request);
  const requestId = crypto.randomUUID();

  const respond = (payload: CreatePostResponse, status = 200) => {
    const response = NextResponse.json<CreatePostResponse>(payload, { status });
    setAnonymousIdCookie(response, anonymousCookie.id);
    return response;
  };

  if (!acceptsSameOrigin(request)) {
    return respond(
      {
        success: false,
        code: "VALIDATION_ERROR",
        message: "投稿を送信できませんでした",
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
    let body: unknown;
    try {
      body = await readSmallJson(request);
    } catch {
      body = {};
    }

    const normalizedInput = normalizePostInput(body);
    const input = {
      ...normalizedInput,
      color: derivePaperColor(normalizedInput.idempotencyKey),
      size: derivePaperSize(normalizedInput.message),
    };
    const fieldErrors = validatePostInput(
      input,
      getConfiguredNgWords(env.BOARDA_NG_WORDS),
    );
    if (hasFieldErrors(fieldErrors)) {
      return respond(
        {
          success: false,
          code: "VALIDATION_ERROR",
          message: "入力内容を確認してください",
          fieldErrors,
        },
        400,
      );
    }

    const existing = await env.DB.prepare(
      `${postSelectSql} where idempotency_key = ?1`,
    )
      .bind(input.idempotencyKey)
      .first<PostRow>();
    if (existing) {
      if (existing.editor_key !== editorKey) {
        return respond(
          {
            success: false,
            code: "VALIDATION_ERROR",
            message: "投稿位置をもう一度選んでください",
          },
          400,
        );
      }
      return respond({
        success: true,
        post: mapPostRow(existing, editorKey),
        nextPostAt: new Date(
          new Date(existing.created_at).getTime() +
            BOARD_LIMITS.cooldownSeconds * 1000,
        ).toISOString(),
        serverTime: new Date().toISOString(),
      });
    }

    const now = new Date();
    const [cooldown, block] = await Promise.all([
      env.DB.prepare(
        "select editor_key, last_edited_at from editor_cooldowns where editor_key = ?1",
      )
        .bind(editorKey)
        .first<CooldownRow>(),
      env.DB.prepare(
        "select editor_key, blocked_until from posting_blocks where editor_key = ?1 and blocked_until > ?2",
      )
        .bind(editorKey, now.toISOString())
        .first<PostingBlockRow>(),
    ]);
    const permission = createPostingPermission(cooldown, block, now);
    if (permission.blockedUntil) {
      return respond(
        {
          success: false,
          code: "POSTING_BLOCKED",
          message: "現在投稿できません",
          blockedUntil: permission.blockedUntil,
          serverTime: now.toISOString(),
        },
        403,
      );
    }
    if (!permission.canPost) {
      return respond(
        {
          success: false,
          code: "EDIT_COOLDOWN_ACTIVE",
          message: "次の投稿までお待ちください",
          nextPostAt: permission.nextPostAt ?? undefined,
          serverTime: now.toISOString(),
        },
        429,
      );
    }

    const postId = crypto.randomUUID();
    const nowIso = now.toISOString();
    try {
      await env.DB.batch([
        env.DB
          .prepare(
            `insert into posts (
              id, message, nickname, color, size, x, y, editor_key,
              idempotency_key, created_at
            ) values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
          )
          .bind(
            postId,
            input.message,
            input.nickname,
            input.color,
            input.size,
            Math.round(input.x),
            Math.round(input.y),
            editorKey,
            input.idempotencyKey,
            nowIso,
          ),
        env.DB.prepare(
          `delete from post_reports where post_id in (
            select id from posts order by sequence desc limit -1 offset ?1
          )`,
        ).bind(BOARD_DIMENSIONS.maxPosts),
        env.DB.prepare(
          `delete from posts where id in (
            select id from posts order by sequence desc limit -1 offset ?1
          )`,
        ).bind(BOARD_DIMENSIONS.maxPosts),
      ]);
    } catch (writeError) {
      // A concurrent retry can lose the unique-key race after the advisory read.
      // Return the winner as an idempotent success instead of exposing a 503.
      const concurrentExisting = await env.DB.prepare(
        `${postSelectSql} where idempotency_key = ?1`,
      )
        .bind(input.idempotencyKey)
        .first<PostRow>();
      if (concurrentExisting) {
        if (concurrentExisting.editor_key !== editorKey) {
          return respond(
            {
              success: false,
              code: "VALIDATION_ERROR",
              message: "投稿位置をもう一度選んでください",
            },
            400,
          );
        }
        return respond({
          success: true,
          post: mapPostRow(concurrentExisting, editorKey),
          nextPostAt: new Date(
            new Date(concurrentExisting.created_at).getTime() +
              BOARD_LIMITS.cooldownSeconds * 1000,
          ).toISOString(),
          serverTime: new Date().toISOString(),
        });
      }

      // The database trigger is the final concurrency guard. Re-read its state
      // so a raced request receives the same domain response as an early check.
      const retryNow = new Date();
      const [currentCooldown, currentBlock] = await Promise.all([
        env.DB.prepare(
          "select editor_key, last_edited_at from editor_cooldowns where editor_key = ?1",
        )
          .bind(editorKey)
          .first<CooldownRow>(),
        env.DB.prepare(
          "select editor_key, blocked_until from posting_blocks where editor_key = ?1 and blocked_until > ?2",
        )
          .bind(editorKey, retryNow.toISOString())
          .first<PostingBlockRow>(),
      ]);
      const currentPermission = createPostingPermission(
        currentCooldown,
        currentBlock,
        retryNow,
      );
      if (currentPermission.blockedUntil) {
        return respond(
          {
            success: false,
            code: "POSTING_BLOCKED",
            message: "現在投稿できません",
            blockedUntil: currentPermission.blockedUntil,
            serverTime: retryNow.toISOString(),
          },
          403,
        );
      }
      if (!currentPermission.canPost) {
        return respond(
          {
            success: false,
            code: "EDIT_COOLDOWN_ACTIVE",
            message: "次の投稿までお待ちください",
            nextPostAt: currentPermission.nextPostAt ?? undefined,
            serverTime: retryNow.toISOString(),
          },
          429,
        );
      }
      throw writeError;
    }

    const created = await env.DB.prepare(`${postSelectSql} where id = ?1`)
      .bind(postId)
      .first<PostRow>();
    if (!created) {
      throw new Error("POST_NOT_CREATED");
    }

    return respond({
      success: true,
      post: mapPostRow(created, editorKey),
      nextPostAt: new Date(
        now.getTime() + BOARD_LIMITS.cooldownSeconds * 1000,
      ).toISOString(),
      serverTime: nowIso,
    });
  } catch (error) {
    const configurationError = isMissingCloudflareConfig(error);
    console.error("Boarda request failed", {
      requestId,
      route: "/api/posts",
      status: configurationError ? 500 : 503,
      classification: configurationError ? "configuration" : "storage",
    });
    const payload: ApiErrorResponse = {
      success: false,
      code: configurationError ? "CONFIGURATION_ERROR" : "STORAGE_UNAVAILABLE",
      message: "投稿できませんでした。もう一度お試しください",
    };
    return respond(payload, configurationError ? 500 : 503);
  }
}
