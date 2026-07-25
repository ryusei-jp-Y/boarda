import { BOARD_LIMITS } from "./constants";
import type {
  CooldownRow,
  Post,
  PostingBlockRow,
  PostingPermission,
  PostRow,
} from "./types";

export function mapPostRow(row: PostRow, editorKey: string): Post {
  return {
    id: row.id,
    sequence: row.sequence,
    message: row.message,
    nickname: row.nickname,
    color: row.color,
    size: row.size,
    x: row.x,
    y: row.y,
    createdAt: row.created_at,
    isOwn: row.editor_key === editorKey,
  };
}
export function createPostingPermission(
  cooldown: CooldownRow | null,
  block: PostingBlockRow | null,
  now = new Date(),
): PostingPermission {
  const blockedUntil = block ? new Date(block.blocked_until) : null;
  if (blockedUntil && blockedUntil > now) {
    return {
      canPost: false,
      nextPostAt: null,
      blockedUntil: blockedUntil.toISOString(),
      remainingSeconds: Math.ceil((blockedUntil.getTime() - now.getTime()) / 1000),
    };
  }

  const nextPostAt = cooldown
    ? new Date(
        new Date(cooldown.last_edited_at).getTime() +
          BOARD_LIMITS.cooldownSeconds * 1000,
      )
    : null;
  const remainingSeconds = nextPostAt
    ? Math.max(0, Math.ceil((nextPostAt.getTime() - now.getTime()) / 1000))
    : 0;

  return {
    canPost: remainingSeconds === 0,
    nextPostAt: remainingSeconds > 0 ? nextPostAt?.toISOString() ?? null : null,
    blockedUntil: null,
    remainingSeconds,
  };
}
