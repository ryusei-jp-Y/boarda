import type { CSSProperties } from "react";
import { PAPER_DIMENSIONS } from "@/lib/board/constants";
import type { Post } from "@/lib/board/types";

export function relativeTime(value: string, nowMs: number): string {
  const elapsedMinutes = Math.max(
    0,
    Math.floor((nowMs - new Date(value).getTime()) / 60_000),
  );
  if (elapsedMinutes < 1) return "たった今";
  if (elapsedMinutes < 60) return `${elapsedMinutes} 分前`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours} 時間前`;
  const elapsedDays = Math.floor(elapsedHours / 24);
  if (elapsedDays < 7) return `${elapsedDays} 日前`;
  return new Intl.DateTimeFormat("ja-JP", {
    month: "long",
    day: "numeric",
  }).format(new Date(value));
}

export default function Paper({
  post,
  newlyCreated,
  nowMs,
  onReport,
  canDelete,
  onDelete,
}: {
  post: Post;
  newlyCreated: boolean;
  nowMs: number;
  onReport: () => void;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const dimensions = PAPER_DIMENSIONS[post.size];
  return (
    <article
      className={`paper paper--${post.color} paper--${post.size}${
        newlyCreated ? " paper--new" : ""
      }`}
      style={{
        left: post.x,
        top: post.y,
        "--paper-width": `${dimensions.width}px`,
        "--paper-height": `${dimensions.height}px`,
        zIndex: post.sequence,
      } as CSSProperties}
      aria-label={`${post.nickname}、${relativeTime(post.createdAt, nowMs)}の投稿: ${post.message}`}
    >
      <span className="paper__pins" aria-hidden="true">
        <i />
        {post.size !== "small" ? <i /> : null}
      </span>
      <p className="paper__message">{post.message}</p>
      <footer className="paper__meta">
        <span className="paper__byline">
          <span className="paper__nickname">{post.nickname}</span>
          <time className="paper__time" dateTime={post.createdAt}>
            {relativeTime(post.createdAt, nowMs)}
          </time>
        </span>
        {canDelete ? (
          <button
            type="button"
            className="paper__delete"
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
          >
            削除
          </button>
        ) : !post.isOwn ? (
          <button
            type="button"
            className="paper__report"
            onClick={(event) => {
              event.stopPropagation();
              onReport();
            }}
          >
            <span aria-hidden="true">⚑</span> 通報
          </button>
        ) : null}
      </footer>
    </article>
  );
}

export function PaperPreview({
  message,
  nickname,
  color,
  size,
  x,
  y,
  saving,
}: {
  message: string;
  nickname: string;
  color: "white" | "gray";
  size: "small" | "medium" | "large";
  x: number;
  y: number;
  saving: boolean;
  idempotencyKey?: string;
}) {
  const dimensions = PAPER_DIMENSIONS[size];
  return (
    <article
      className={`paper paper--${color} paper--${size} paper--preview${
        saving ? " paper--saving" : ""
      }`}
      style={{
        left: x,
        top: y,
        "--paper-width": `${dimensions.width}px`,
        "--paper-height": `${dimensions.height}px`,
      } as CSSProperties}
      aria-label="投稿位置のプレビュー"
    >
      <span className="paper__pins" aria-hidden="true">
        <i />
        {size !== "small" ? <i /> : null}
      </span>
      <p className="paper__message">{message}</p>
      <footer className="paper__meta">
        <span className="paper__nickname">{nickname}</span>
      </footer>
      {saving ? <span className="paper__saving-label">投稿しています</span> : null}
    </article>
  );
}
