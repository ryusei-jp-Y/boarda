"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { BOARD_LIMITS } from "@/lib/board/constants";
import { mapBoardRow } from "@/lib/board/format";
import type {
  Board,
  BoardPayload,
  BoardRow,
  EditPermission,
  UpdateBoardResponse,
} from "@/lib/board/types";
import {
  hasFieldErrors,
  normalizeBoardInput,
  validateBoardInput,
} from "@/lib/board/validation";
import type { BoardFieldErrors } from "@/lib/board/validation";
import { useCountdown } from "./useCountdown";

type RealtimeStatus = "idle" | "connecting" | "connected" | "disconnected" | "error";

const INITIAL_PERMISSION: EditPermission = {
  canEdit: true,
  nextEditableAt: null,
  remainingSeconds: 0,
};

function formatDateTime(value: string | null): string {
  if (!value) {
    return "まだ更新されていません";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function getMessageCount(message: string): string {
  return `${message.length}/${BOARD_LIMITS.messageMaxLength}`;
}

export default function BoardApp() {
  const [board, setBoard] = useState<Board | null>(null);
  const [editPermission, setEditPermission] =
    useState<EditPermission>(INITIAL_PERMISSION);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>("idle");

  const remainingSeconds = useCountdown(editPermission.nextEditableAt);
  const canEdit = editPermission.canEdit || remainingSeconds === 0;

  async function loadBoard() {
    setIsLoading(true);
    setPageError(null);

    try {
      const response = await fetch("/api/board", {
        cache: "no-store",
      });
      const payload = (await response.json()) as BoardPayload | UpdateBoardResponse;

      if (!response.ok || "success" in payload) {
        throw new Error(
          "message" in payload
            ? payload.message
            : "掲示板を読み込めませんでした。",
        );
      }

      setBoard(payload.board);
      setEditPermission(payload.editPermission);
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : "掲示板を読み込めませんでした。",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadBoard();
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();

    if (!supabase || !board?.id) {
      return;
    }

    setRealtimeStatus("connecting");

    const channel = supabase
      .channel("boarda-board")
      .on<BoardRow>(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "boards",
          filter: `id=eq.${board.id}`,
        },
        (payload) => {
          setBoard(mapBoardRow(payload.new));
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeStatus("error");
        } else if (status === "CLOSED") {
          setRealtimeStatus("disconnected");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [board?.id]);

  async function handleUpdated(response: Extract<UpdateBoardResponse, { success: true }>) {
    setBoard(response.board);
    setEditPermission({
      canEdit: false,
      nextEditableAt: response.nextEditableAt,
      remainingSeconds: BOARD_LIMITS.cooldownSeconds,
    });
    setSuccessMessage("掲示板を更新しました。");
  }

  const updatedAt = board?.updatedAt ?? null;
  const statusText = useMemo(() => {
    if (isLoading) {
      return "確認中です";
    }

    if (pageError) {
      return "読み込み後に編集できます";
    }

    return canEdit
      ? "編集できます"
      : `あと ${formatDuration(remainingSeconds)} で編集できます`;
  }, [canEdit, isLoading, pageError, remainingSeconds]);
  const formCanEdit = canEdit && !isLoading && !pageError;
  const realtimeText = useMemo(() => {
    if (realtimeStatus === "connected") {
      return "リアルタイム接続中";
    }

    if (realtimeStatus === "error" || realtimeStatus === "disconnected") {
      return "リアルタイム再接続待ち";
    }

    return "リアルタイム準備中";
  }, [realtimeStatus]);

  const statusTone = pageError
    ? "status-card--average"
    : isLoading
      ? "status-card--primary"
      : canEdit
        ? "status-card--pass"
        : "status-card--average";

  const realtimeTone =
    realtimeStatus === "connected"
      ? "connection-chip--connected"
      : realtimeStatus === "error" || realtimeStatus === "disconnected"
        ? "connection-chip--waiting"
        : "connection-chip--preparing";

  return (
    <main className="app-shell">
      <div className="aurora" aria-hidden="true">
        <span className="aurora__blob aurora__blob--1" />
        <span className="aurora__blob aurora__blob--2" />
        <span className="aurora__blob aurora__blob--3" />
      </div>

      <div className="app-container">
        <header className="main-header">
          <div>
            <p className="overline">Single shared board</p>
            <h1 className="main-header__name">Boarda</h1>
          </div>
          <p className="main-header__description">
            ひとつだけの掲示板に、伝言の紙を重ねるように最新のメッセージを貼ります。
          </p>
        </header>

        <section className="board-layout">
          <article className="panel message-panel">
            <div className="panel__title">
              <span className="panel__title-mark" aria-hidden="true" />
              Current message
            </div>
            <div className="message-card">
                {isLoading ? (
                  <BoardState
                    title="読み込み中"
                    body="掲示板を確認しています。"
                    isBusy
                  />
                ) : pageError ? (
                  <BoardState
                    title="読み込めませんでした"
                    body={pageError}
                    actionLabel="再読み込み"
                    onAction={loadBoard}
                  />
                ) : board ? (
                  <>
                    <p className="message-card__body">
                      {board.message}
                    </p>
                    <div className="message-card__meta">
                      <p className="message-card__author">
                        {board.nickname ?? "名無しの書き手"}
                      </p>
                      <p className="message-card__time">
                        最終更新: {formatDateTime(updatedAt)}
                      </p>
                    </div>
                  </>
                ) : (
                  <BoardState
                    title="まだ紙は貼られていません"
                    body="最初のメッセージを書いて掲示板を始めましょう。"
                  />
                )}
            </div>
          </article>

          <aside className="side-stack">
            <section
              className={`panel status-card ${statusTone}`}
              aria-live="polite"
            >
              <p className="panel__title">Edit status</p>
              <h2 className="status-card__value">{statusText}</h2>
              <p className={`connection-chip ${realtimeTone}`}>
                <span className="connection-chip__dot" aria-hidden="true" />
                {realtimeText}
              </p>
            </section>

            <EditForm
              board={board}
              canEdit={formCanEdit}
              onUpdated={handleUpdated}
              onFailure={setSuccessMessage}
            />

            <div className="toast-region" aria-live="polite">
              {successMessage ? (
                <p className="toast toast--success">
                  <span aria-hidden="true">✓</span> {successMessage}
                </p>
              ) : null}
            </div>
          </aside>
        </section>

        <footer className="app-footer">
          Boarda MVP / 投稿内容はHTMLとして実行されません。
        </footer>
      </div>
    </main>
  );
}

function BoardState({
  title,
  body,
  actionLabel,
  onAction,
  isBusy = false,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  isBusy?: boolean;
}) {
  return (
    <div className="board-state" role="status" aria-live="polite">
      <span
        className={`board-state__pulse${isBusy ? " board-state__pulse--busy" : ""}`}
        aria-hidden="true"
      />
      <h2>{title}</h2>
      <p>{body}</p>
      {actionLabel && onAction ? (
        <button
          className="btn btn--primary"
          type="button"
          onClick={onAction}
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

function EditForm({
  board,
  canEdit,
  onUpdated,
  onFailure,
}: {
  board: Board | null;
  canEdit: boolean;
  onUpdated: (response: Extract<UpdateBoardResponse, { success: true }>) => void;
  onFailure: (message: string | null) => void;
}) {
  const [message, setMessage] = useState(board?.message ?? "");
  const [nickname, setNickname] = useState(board?.nickname ?? "");
  const [fieldErrors, setFieldErrors] = useState<BoardFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setMessage(board?.message ?? "");
    setNickname(board?.nickname ?? "");
  }, [board?.message, board?.nickname]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onFailure(null);
    setFormError(null);

    const normalized = normalizeBoardInput({ message, nickname });
    const errors = validateBoardInput(normalized);

    if (hasFieldErrors(errors)) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/board", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(normalized),
      });
      const payload = (await response.json()) as UpdateBoardResponse;

      if (!payload.success) {
        setFieldErrors(payload.fieldErrors ?? {});
        setFormError(payload.message);
        return;
      }

      onUpdated(payload);
    } catch {
      setFormError("通信に失敗しました。もう一度送信できます。");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      className="panel edit-form"
      onSubmit={handleSubmit}
    >
      <p className="panel__title">Update board</p>
      <h2 className="edit-form__heading">掲示板を貼り替える</h2>

      <div className="form-field">
        <div className="form-field__label-row">
          <label htmlFor="message">
            メッセージ
          </label>
          <span className="form-field__count">{getMessageCount(message)}</span>
        </div>
        <textarea
          id="message"
          value={message}
          maxLength={BOARD_LIMITS.messageMaxLength}
          disabled={!canEdit || isSubmitting}
          aria-invalid={Boolean(fieldErrors.message)}
          aria-describedby={fieldErrors.message ? "message-error" : undefined}
          onChange={(event) => setMessage(event.target.value)}
        />
        {fieldErrors.message ? (
          <p id="message-error" className="form-field__error">
            {fieldErrors.message.join(" ")}
          </p>
        ) : null}
      </div>

      <div className="form-field">
        <label htmlFor="nickname">
          ニックネーム
        </label>
        <input
          id="nickname"
          value={nickname}
          maxLength={BOARD_LIMITS.nicknameMaxLength}
          disabled={!canEdit || isSubmitting}
          aria-invalid={Boolean(fieldErrors.nickname)}
          aria-describedby={fieldErrors.nickname ? "nickname-error" : undefined}
          onChange={(event) => setNickname(event.target.value)}
        />
        {fieldErrors.nickname ? (
          <p id="nickname-error" className="form-field__error">
            {fieldErrors.nickname.join(" ")}
          </p>
        ) : null}
      </div>

      {formError ? (
        <p className="banner banner--error">
          <span aria-hidden="true">!</span> {formError}
        </p>
      ) : null}

      <button
        className="btn btn--primary edit-form__submit"
        type="submit"
        disabled={!canEdit || isSubmitting}
      >
        {isSubmitting ? (
          <>
            <span className="spinner" aria-hidden="true" />
            更新中
          </>
        ) : canEdit ? "貼り替える" : "まだ編集できません"}
      </button>
    </form>
  );
}
