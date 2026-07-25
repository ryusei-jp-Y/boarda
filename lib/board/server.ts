import { BOARD_DIMENSIONS } from "./constants";
import { createPostingPermission, mapPostRow } from "./format";
import type {
  BoardPayload,
  CooldownRow,
  PostingBlockRow,
  PostRow,
} from "./types";

const POST_SELECT = `
  select id, sequence, message, nickname, color, size, x, y, editor_key, created_at
  from posts
`;

export async function getBoardPayload(
  db: D1Database,
  editorKey: string,
): Promise<BoardPayload> {
  const now = new Date();
  const [postsResult, cooldown, block] = await Promise.all([
    db
      .prepare(`${POST_SELECT} order by sequence asc limit ?1`)
      .bind(BOARD_DIMENSIONS.maxPosts)
      .all<PostRow>(),
    db
      .prepare(
        "select editor_key, last_edited_at from editor_cooldowns where editor_key = ?1",
      )
      .bind(editorKey)
      .first<CooldownRow>(),
    db
      .prepare(
        "select editor_key, blocked_until from posting_blocks where editor_key = ?1 and blocked_until > ?2",
      )
      .bind(editorKey, now.toISOString())
      .first<PostingBlockRow>(),
  ]);

  return {
    board: BOARD_DIMENSIONS,
    posts: (postsResult.results ?? []).map((post) => mapPostRow(post, editorKey)),
    postingPermission: createPostingPermission(cooldown, block, now),
    serverTime: now.toISOString(),
  };
}

export const postSelectSql = POST_SELECT;
