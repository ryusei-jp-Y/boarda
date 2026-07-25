"use client";

import Link from "next/link";
import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { BOARD_LIMITS } from "@/lib/board/constants";
import { CURRENT_VERSION } from "@/lib/releases";
import type {
  Post,
  ReportPostResponse,
  ReportReason,
} from "@/lib/board/types";
import { countGraphemes } from "@/lib/board/validation";

export type ComposeDraft = {
  message: string;
  nickname: string;
};

export function DialogShell({
  title,
  children,
  compact = false,
  closeOnBackdrop = false,
  onClose,
}: {
  title: string;
  children: ReactNode;
  compact?: boolean;
  closeOnBackdrop?: boolean;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("hidden"));
      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === panelRef.current)
      ) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previous?.focus();
    };
  }, []);

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panelRef}
        className={`dialog${compact ? " dialog--compact" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`dialog-title-${title}`}
        tabIndex={-1}
      >
        <header className="dialog__header">
          <h2 id={`dialog-title-${title}`}>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function ComposeDialog({
  draft,
  onChange,
  onClose,
  onNext,
}: {
  draft: ComposeDraft;
  onChange: (draft: ComposeDraft) => void;
  onClose: () => void;
  onNext: () => void;
}) {
  const messageCount = countGraphemes(draft.message.trim());
  const nicknameCount = countGraphemes(draft.nickname.trim());
  const messageError = !draft.message.trim()
    ? "投稿内容を入力してください"
    : messageCount > BOARD_LIMITS.messageMaxLength
      ? "投稿内容は 200 文字以内で入力してください"
      : null;
  const nicknameError = !draft.nickname.trim()
    ? "ニックネームを入力してください"
    : nicknameCount > BOARD_LIMITS.nicknameMaxLength
      ? "ニックネームは 12 文字以内で入力してください"
      : null;
  const valid = !messageError && !nicknameError;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid) onNext();
  }

  return (
    <DialogShell title="投稿を書く" onClose={onClose}>
      <form className="compose-form" onSubmit={submit}>
        <div className="dialog__body">
          <label className="field">
            <span className="field__label-row">
              <span>投稿内容</span>
              {messageCount >= 160 ? <small>{messageCount} / 200</small> : null}
            </span>
            <textarea
              value={draft.message}
              aria-invalid={Boolean(messageError)}
              onChange={(event) => onChange({ ...draft, message: event.target.value })}
              placeholder="ここに残したいこと"
            />
            {messageError && draft.message.length > 0 ? (
              <span className="field__error">{messageError}</span>
            ) : null}
          </label>

          <label className="field">
            <span className="field__label-row">
              <span>ニックネーム</span>
              <small>{nicknameCount} / 12</small>
            </span>
            <input
              value={draft.nickname}
              aria-invalid={Boolean(nicknameError)}
              onChange={(event) => onChange({ ...draft, nickname: event.target.value })}
              placeholder="この紙に添える名前"
            />
            {nicknameError && draft.nickname.length > 0 ? (
              <span className="field__error">{nicknameError}</span>
            ) : null}
          </label>

          <p className="form-note form-note--paper">
            紙の色はランダムに、大きさは内容に合わせて決まります。
          </p>
          <p className="form-note">
            投稿すると<Link href="/terms">利用規約</Link>に同意したものとします。
          </p>
        </div>
        <footer className="dialog__actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" className="button button--primary" disabled={!valid}>
            次へ
          </button>
        </footer>
      </form>
    </DialogShell>
  );
}

export function InfoDialog({ onClose }: { onClose: () => void }) {
  return (
    <DialogShell title="Boarda" compact closeOnBackdrop onClose={onClose}>
      <div className="dialog__body info-copy">
        <p>好きな場所に投稿できる、みんなの掲示板です。</p>
        <p>
          右下の「投稿」から内容を入力できます。入力後、掲示板上で投稿する場所を選びます。
        </p>
        <p className="info-version">Version {CURRENT_VERSION}</p>
        <nav className="info-links" aria-label="Boardaについて">
          <Link href="/privacy">プライバシー</Link>
          <Link href="/terms">利用規約</Link>
          <Link href="/releases">リリースノート</Link>
        </nav>
      </div>
    </DialogShell>
  );
}

const REPORT_REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: "abusive", label: "不快・攻撃的" },
  { value: "personal_information", label: "個人情報" },
  { value: "spam", label: "スパム・荒らし" },
  { value: "other", label: "その他" },
];

export function ReportDialog({
  post,
  onClose,
  onReported,
}: {
  post: Post;
  onClose: () => void;
  onReported: (postId: string) => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!reason || submitting) return;
    setSubmitting(true);
    setError(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(`/api/posts/${post.id}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
        signal: controller.signal,
      });
      const payload = (await response.json()) as ReportPostResponse;
      if (!payload.success) throw new Error(payload.message);
      onReported(post.id);
    } catch (cause) {
      setError(
        cause instanceof Error && cause.name !== "AbortError"
          ? cause.message
          : "通報できませんでした。もう一度お試しください",
      );
    } finally {
      window.clearTimeout(timeout);
      setSubmitting(false);
    }
  }

  return (
    <DialogShell title="投稿を通報" compact onClose={onClose}>
      <form onSubmit={submit}>
        <div className="dialog__body">
          <p className="report-intro">
            理由を選んでください。通報後、この投稿はあなたの画面で非表示になります。
          </p>
          <div className="report-options">
            {REPORT_REASONS.map((option) => (
              <label key={option.value}>
                <input
                  type="radio"
                  name="report-reason"
                  checked={reason === option.value}
                  onChange={() => setReason(option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
          {error ? <p className="inline-error">{error}</p> : null}
        </div>
        <footer className="dialog__actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            キャンセル
          </button>
          <button
            type="submit"
            className="button button--danger"
            disabled={!reason || submitting}
          >
            {submitting ? "通報しています" : "通報して非表示"}
          </button>
        </footer>
      </form>
    </DialogShell>
  );
}

export function AdminDeleteDialog({
  post,
  deleting,
  error,
  onClose,
  onConfirm,
}: {
  post: Post;
  deleting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <DialogShell title="投稿を削除" compact onClose={onClose}>
      <div className="dialog__body admin-delete-copy">
        <p>この投稿を掲示板から削除します。元に戻すことはできません。</p>
        <blockquote>
          <strong>{post.nickname}</strong>
          <span>{post.message}</span>
        </blockquote>
        <p className="form-note">
          本文とニックネームは保持せず、再発防止に必要な最小限の記録だけを30日間保存します。
        </p>
        {error ? <p className="inline-error" role="alert">{error}</p> : null}
      </div>
      <footer className="dialog__actions">
        <button type="button" className="button button--ghost" disabled={deleting} onClick={onClose}>
          キャンセル
        </button>
        <button type="button" className="button button--danger" disabled={deleting} onClick={onConfirm}>
          {deleting ? "削除しています" : "削除する"}
        </button>
      </footer>
    </DialogShell>
  );
}
