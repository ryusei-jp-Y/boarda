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

  return (
    <main className="min-h-screen bg-[#f3ead8] text-[#241b15]">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 py-6 sm:px-8 lg:px-10">
        <header className="mb-6 flex flex-col gap-2 border-b border-[#b99263] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#7b4a28]">
              single shared board
            </p>
            <h1 className="mt-1 text-4xl font-black sm:text-5xl">Boarda</h1>
          </div>
          <p className="max-w-md text-sm leading-6 text-[#5d4636]">
            ひとつだけの掲示板に、伝言の紙を重ねるように最新のメッセージを貼ります。
          </p>
        </header>

        <section className="grid flex-1 gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div className="rounded-sm border-4 border-[#6f4428] bg-[#8f5b35] p-3 shadow-[0_18px_50px_rgba(71,43,24,0.22)]">
            <article className="min-h-[420px] rounded-sm border border-[#4f2e1c] bg-[#b17445] p-4">
              <div className="flex min-h-[380px] flex-col justify-between rounded-sm border border-[#d9b37b] bg-[#fff7df] p-5 shadow-inner sm:p-7">
                {isLoading ? (
                  <BoardState title="読み込み中" body="掲示板を確認しています。" />
                ) : pageError ? (
                  <BoardState
                    title="読み込めませんでした"
                    body={pageError}
                    actionLabel="再読み込み"
                    onAction={loadBoard}
                  />
                ) : board ? (
                  <>
                    <p className="whitespace-pre-wrap break-words text-xl font-semibold leading-9 text-[#2c2119] sm:text-2xl">
                      {board.message}
                    </p>
                    <div className="mt-8 border-t border-[#dfc894] pt-4 text-sm text-[#6a4e39]">
                      <p className="font-bold text-[#3f2b1e]">
                        {board.nickname ?? "名無しの書き手"}
                      </p>
                      <p className="mt-1">最終更新: {formatDateTime(updatedAt)}</p>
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
          </div>

          <aside className="flex flex-col gap-4">
            <section
              className="border border-[#c59d67] bg-[#fffaf0] p-5"
              aria-live="polite"
            >
              <h2 className="text-lg font-bold">編集状態</h2>
              <p className="mt-3 text-2xl font-black text-[#3d2a1d]">
                {statusText}
              </p>
              <p className="mt-2 text-sm text-[#6b5140]">{realtimeText}</p>
            </section>

            <EditForm
              board={board}
              canEdit={formCanEdit}
              onUpdated={handleUpdated}
              onFailure={setSuccessMessage}
            />

            <div aria-live="polite">
              {successMessage ? (
                <p className="border border-[#5c8b5a] bg-[#f1fbef] px-4 py-3 text-sm font-semibold text-[#2b642f]">
                  {successMessage}
                </p>
              ) : null}
            </div>
          </aside>
        </section>

        <footer className="mt-8 border-t border-[#c9a56f] pt-4 text-xs text-[#73533f]">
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
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center text-center">
      <h2 className="text-2xl font-black">{title}</h2>
      <p className="mt-3 max-w-sm leading-7 text-[#6a4e39]">{body}</p>
      {actionLabel && onAction ? (
        <button
          className="mt-5 min-h-11 border border-[#6f4428] bg-[#6f4428] px-5 py-2 font-bold text-white transition hover:bg-[#4f2e1c] focus:outline-none focus:ring-4 focus:ring-[#dcb173]"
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
      className="border border-[#c59d67] bg-[#fffaf0] p-5"
      onSubmit={handleSubmit}
    >
      <h2 className="text-lg font-bold">掲示板を貼り替える</h2>

      <div className="mt-5">
        <div className="flex items-end justify-between gap-3">
          <label className="font-semibold" htmlFor="message">
            メッセージ
          </label>
          <span className="text-xs text-[#725541]">{getMessageCount(message)}</span>
        </div>
        <textarea
          id="message"
          className="mt-2 min-h-36 w-full resize-y border border-[#b48a58] bg-white px-3 py-3 leading-7 outline-none transition focus:border-[#5d3824] focus:ring-4 focus:ring-[#dcb173]"
          value={message}
          maxLength={BOARD_LIMITS.messageMaxLength}
          disabled={!canEdit || isSubmitting}
          aria-describedby={fieldErrors.message ? "message-error" : undefined}
          onChange={(event) => setMessage(event.target.value)}
        />
        {fieldErrors.message ? (
          <p id="message-error" className="mt-2 text-sm font-semibold text-[#a12f1f]">
            {fieldErrors.message.join(" ")}
          </p>
        ) : null}
      </div>

      <div className="mt-4">
        <label className="font-semibold" htmlFor="nickname">
          ニックネーム
        </label>
        <input
          id="nickname"
          className="mt-2 min-h-11 w-full border border-[#b48a58] bg-white px-3 py-2 outline-none transition focus:border-[#5d3824] focus:ring-4 focus:ring-[#dcb173]"
          value={nickname}
          maxLength={BOARD_LIMITS.nicknameMaxLength}
          disabled={!canEdit || isSubmitting}
          aria-describedby={fieldErrors.nickname ? "nickname-error" : undefined}
          onChange={(event) => setNickname(event.target.value)}
        />
        {fieldErrors.nickname ? (
          <p id="nickname-error" className="mt-2 text-sm font-semibold text-[#a12f1f]">
            {fieldErrors.nickname.join(" ")}
          </p>
        ) : null}
      </div>

      {formError ? (
        <p className="mt-4 border border-[#d07a62] bg-[#fff2ed] px-3 py-2 text-sm font-semibold text-[#9a2f1f]">
          {formError}
        </p>
      ) : null}

      <button
        className="mt-5 min-h-12 w-full border border-[#5d3824] bg-[#5d3824] px-4 py-3 font-black text-white transition hover:bg-[#3d2417] focus:outline-none focus:ring-4 focus:ring-[#dcb173] disabled:cursor-not-allowed disabled:border-[#b7a38b] disabled:bg-[#b7a38b]"
        type="submit"
        disabled={!canEdit || isSubmitting}
      >
        {isSubmitting ? "更新中" : canEdit ? "貼り替える" : "まだ編集できません"}
      </button>
    </form>
  );
}
