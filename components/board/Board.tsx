"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BOARD_DIMENSIONS, BOARD_LIMITS, PAPER_DIMENSIONS } from "@/lib/board/constants";
import { derivePaperColor, derivePaperSize } from "@/lib/board/presentation";
import type {
  ApiErrorResponse,
  BoardPayload,
  CreatePostResponse,
  Post,
  PostingPermission,
} from "@/lib/board/types";
import BoardViewport, { type PlacementDraft } from "./BoardViewport";
import {
  AdminDeleteDialog,
  ComposeDialog,
  type ComposeDraft,
  InfoDialog,
  ReportDialog,
} from "./Dialogs";
import {
  DEFAULT_LOCAL_STATE,
  loadLocalState,
  saveLocalState,
  type BoardLocalState,
} from "./localState";
import type { ViewportRect } from "./Minimap";
import { useCountdown } from "./useCountdown";

type Flow = "closed" | "compose" | "placement";
type LoadState = "loading" | "ready" | "initial-error" | "refresh-error";

const EMPTY_PERMISSION: PostingPermission = {
  canPost: true,
  nextPostAt: null,
  blockedUntil: null,
  remainingSeconds: 0,
};

export default function BoardApp({
  adminMode = false,
  onAdminLogout,
  onAdminUnauthorized,
}: {
  adminMode?: boolean;
  onAdminLogout?: () => void;
  onAdminUnauthorized?: () => void;
} = {}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [permission, setPermission] = useState<PostingPermission>(EMPTY_PERMISSION);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [flow, setFlow] = useState<Flow>("closed");
  const [infoOpen, setInfoOpen] = useState(false);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [deletePost, setDeletePost] = useState<Post | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [localState, setLocalState] = useState<BoardLocalState | null>(null);
  const [draft, setDraft] = useState<ComposeDraft>({
    message: "",
    nickname: "",
  });
  const [placement, setPlacement] = useState<PlacementDraft | null>(null);
  const [placementError, setPlacementError] = useState<string | null>(null);
  const [newPostId, setNewPostId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isTouchPlacement, setIsTouchPlacement] = useState(false);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const retryDelayRef = useRef(30_000);
  const localSaveTimerRef = useRef<number | null>(null);
  const viewportStateRef = useRef<ViewportRect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });

  const countdownTarget = permission.blockedUntil ?? permission.nextPostAt;
  const remainingSeconds = useCountdown(countdownTarget, serverClockOffsetMs);
  const canPost = permission.canPost || remainingSeconds === 0;
  const visiblePosts = useMemo(
    () => posts.filter((post) => !localState?.hiddenPostIds.includes(post.id)),
    [localState?.hiddenPostIds, posts],
  );
  useEffect(() => {
    const restored = loadLocalState();
    setLocalState(restored);
    setDraft((current) => ({
      ...current,
      nickname: restored.nickname,
    }));
    setIsTouchPlacement(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  const loadBoard = useCallback(async (initial = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch("/api/board", {
        cache: "no-store",
        signal: controller.signal,
      });
      const payload = (await response.json()) as BoardPayload | ApiErrorResponse;
      if (!response.ok || "success" in payload) {
        throw new Error("投稿を読み込めませんでした");
      }
      setPosts(payload.posts);
      setPermission(payload.postingPermission);
      setServerClockOffsetMs(
        new Date(payload.serverTime).getTime() - Date.now(),
      );
      retryDelayRef.current = 30_000;
      setLoadState("ready");
    } catch {
      if (controller.signal.aborted && abortRef.current !== controller) return;
      setLoadState((current) =>
        initial || current === "loading" || current === "initial-error"
          ? "initial-error"
          : "refresh-error",
      );
      retryDelayRef.current = Math.min(retryDelayRef.current * 2, 120_000);
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    void loadBoard(true);
    return () => abortRef.current?.abort();
  }, [loadBoard]);

  useEffect(() => {
    let timeoutId: number;
    function schedule() {
      timeoutId = window.setTimeout(async () => {
        if (document.visibilityState === "visible") await loadBoard(false);
        schedule();
      }, retryDelayRef.current);
    }
    function refreshOnVisible() {
      if (document.visibilityState === "visible") void loadBoard(false);
    }
    schedule();
    document.addEventListener("visibilitychange", refreshOnVisible);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", refreshOnVisible);
    };
  }, [loadBoard]);

  useEffect(() => {
    const hasUnsubmittedWork = Boolean(draft.message.trim()) || flow === "placement";
    function confirmDeparture(event: BeforeUnloadEvent) {
      if (!hasUnsubmittedWork) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", confirmDeparture);
    return () => window.removeEventListener("beforeunload", confirmDeparture);
  }, [draft.message, flow]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (reportPost) setReportPost(null);
      else if (deletePost) setDeletePost(null);
      else if (infoOpen) setInfoOpen(false);
      else if (flow === "placement") {
        setFlow("compose");
        setPlacementError(null);
      }
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [deletePost, flow, infoOpen, reportPost]);

  function persistLocal(next: BoardLocalState) {
    setLocalState(next);
    saveLocalState({
      version: next.version,
      scrollLeft: next.scrollLeft,
      scrollTop: next.scrollTop,
      nickname: next.nickname,
      hiddenPostIds: next.hiddenPostIds,
    });
  }

  function handleViewportChange(viewport: ViewportRect) {
    viewportStateRef.current = viewport;
    if (!localState) return;
    const next = {
      ...localState,
      scrollLeft: viewport.left,
      scrollTop: viewport.top,
    };
    setLocalState(next);
    if (localSaveTimerRef.current) window.clearTimeout(localSaveTimerRef.current);
    localSaveTimerRef.current = window.setTimeout(() => persistLocal(next), 250);
  }

  function startPlacement() {
    if (!viewportRef.current) return;
    const message = draft.message.trim();
    const nickname = draft.nickname.trim();
    const idempotencyKey = crypto.randomUUID();
    const size = derivePaperSize(message);
    const color = derivePaperColor(idempotencyKey);
    const dimensions = PAPER_DIMENSIONS[size];
    const currentViewport = viewportStateRef.current;
    const centerX = currentViewport.width
      ? currentViewport.left + currentViewport.width / 2
      : viewportRef.current.scrollLeft + viewportRef.current.clientWidth / 2;
    const centerY = currentViewport.height
      ? currentViewport.top + currentViewport.height / 2
      : viewportRef.current.scrollTop + viewportRef.current.clientHeight / 2;
    const x = clamp(
      centerX - dimensions.width / 2,
      BOARD_DIMENSIONS.edgePadding,
      BOARD_DIMENSIONS.width - dimensions.width - BOARD_DIMENSIONS.edgePadding,
    );
    const y = clamp(
      centerY - dimensions.height / 2,
      BOARD_DIMENSIONS.edgePadding,
      BOARD_DIMENSIONS.height - dimensions.height - BOARD_DIMENSIONS.edgePadding,
    );
    setDraft((current) => ({
      ...current,
      message: current.message.trim(),
      nickname: current.nickname.trim(),
    }));
    setPlacement({
      message,
      nickname,
      color,
      size,
      x,
      y,
      saving: false,
      idempotencyKey,
    });
    setPlacementError(null);
    setFlow("placement");
  }

  async function submitPlacement() {
    if (!placement || placement.saving) return;
    setPlacement((current) => (current ? { ...current, saving: true } : null));
    setPlacementError(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(placement),
        signal: controller.signal,
      });
      const payload = (await response.json()) as CreatePostResponse;
      if (!payload.success) {
        if (payload.serverTime) {
          setServerClockOffsetMs(
            new Date(payload.serverTime).getTime() - Date.now(),
          );
        }
        if (payload.code === "EDIT_COOLDOWN_ACTIVE" || payload.code === "POSTING_BLOCKED") {
          setPermission({
            canPost: false,
            nextPostAt: payload.nextPostAt ?? null,
            blockedUntil: payload.blockedUntil ?? null,
            remainingSeconds: 1,
          });
        }
        throw new Error(payload.message);
      }
      setServerClockOffsetMs(
        new Date(payload.serverTime).getTime() - Date.now(),
      );
      setPosts((current) =>
        [...current.filter((post) => post.id !== payload.post.id), payload.post]
          .sort((a, b) => a.sequence - b.sequence)
          .slice(-BOARD_DIMENSIONS.maxPosts),
      );
      setPermission({
        canPost: false,
        nextPostAt: payload.nextPostAt,
        blockedUntil: null,
        remainingSeconds: BOARD_LIMITS.cooldownSeconds,
      });
      setNewPostId(payload.post.id);
      window.setTimeout(() => setNewPostId(null), 700);
      const nextLocal = localState ?? DEFAULT_LOCAL_STATE;
      persistLocal({
        ...nextLocal,
        nickname: placement.nickname,
      });
      setDraft({
        message: "",
        nickname: placement.nickname,
      });
      setPlacement(null);
      setFlow("closed");
    } catch (error) {
      setPlacementError(
        error instanceof Error && error.name !== "AbortError"
          ? error.message
          : "投稿できませんでした。もう一度お試しください",
      );
      setPlacement((current) => (current ? { ...current, saving: false } : null));
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function handleReported(postId: string) {
    const nextLocal = localState ?? DEFAULT_LOCAL_STATE;
    persistLocal({
      ...nextLocal,
      hiddenPostIds: [...new Set([...nextLocal.hiddenPostIds, postId])],
    });
    setReportPost(null);
  }

  async function confirmPostDeletion() {
    if (!deletePost || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/admin/posts/${deletePost.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json()) as import("@/lib/board/types").AdminDeletePostResponse;
      if (!payload.success) {
        if (payload.code === "ADMIN_UNAUTHORIZED") {
          onAdminUnauthorized?.();
          return;
        }
        throw new Error(payload.message);
      }
      setPosts((current) => current.filter((post) => post.id !== payload.postId));
      setDeletePost(null);
      showTemporaryStatus("投稿を削除しました", setStatusMessage);
    } catch (cause) {
      setDeleteError(
        cause instanceof Error ? cause.message : "削除できませんでした",
      );
    } finally {
      setDeleting(false);
    }
  }

  const postingLabel = permission.blockedUntil
    ? `投稿停止中 あと ${formatLongDuration(remainingSeconds)}`
    : `次の投稿まで あと ${formatDuration(remainingSeconds)}`;

  return (
    <main className="board-app">
      <BoardViewport
        viewportRef={viewportRef}
        posts={visiblePosts}
        newPostId={newPostId}
        placement={placement}
        isTouchPlacement={isTouchPlacement}
        initialPosition={
          localState
            ? { left: localState.scrollLeft, top: localState.scrollTop }
            : null
        }
        onViewportChange={handleViewportChange}
        onPlacementMove={(x, y) =>
          setPlacement((current) => (current ? { ...current, x, y } : null))
        }
        onPlacementConfirm={() => void submitPlacement()}
        onReport={setReportPost}
        adminMode={adminMode}
        onDelete={(post) => {
          setDeleteError(null);
          setDeletePost(post);
        }}
      />

      {adminMode ? (
        <div className="admin-bar" role="status">
          <span><i aria-hidden="true" />管理者モード</span>
          <button type="button" onClick={onAdminLogout}>ログアウト</button>
        </div>
      ) : null}

      <button className="brand-button" type="button" onClick={() => setInfoOpen(true)}>
        Boarda
      </button>

      <div className="post-action-wrap">
        {!canPost ? <p className="cooldown-label">{postingLabel}</p> : null}
        <button
          className="post-action"
          type="button"
          disabled={!canPost || loadState === "loading" || flow === "placement"}
          onClick={() => setFlow("compose")}
          aria-label="投稿"
        >
          <PenIcon />
          <span>投稿</span>
        </button>
      </div>

      {flow === "placement" ? (
        <div className="placement-controls" aria-live="polite">
          <p>{isTouchPlacement ? "掲示板を動かして場所を決めます" : "貼りたい場所をクリックします"}</p>
          {placementError ? <p className="inline-error">{placementError}</p> : null}
          <div>
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setFlow("compose");
                setPlacementError(null);
              }}
            >
              戻る
            </button>
            {placementError ? (
              <button type="button" className="button button--primary" onClick={() => void submitPlacement()}>
                再試行
              </button>
            ) : isTouchPlacement ? (
              <button
                type="button"
                className="button button--primary"
                disabled={placement?.saving}
                onClick={() => void submitPlacement()}
              >
                {placement?.saving ? "投稿しています" : "この場所に投稿"}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {loadState === "loading" ? (
        <p className="board-status board-status--bottom">投稿を読み込んでいます</p>
      ) : null}
      {loadState === "initial-error" ? (
        <div className="board-load-error">
          <p>投稿を読み込めませんでした</p>
          <button type="button" className="button button--light" onClick={() => void loadBoard(true)}>
            再読み込み
          </button>
        </div>
      ) : null}
      {loadState === "refresh-error" ? (
        <p className="board-status board-status--bottom">最新の状態を取得できませんでした</p>
      ) : null}
      {statusMessage ? (
        <p className="board-status board-status--bottom" aria-live="polite">{statusMessage}</p>
      ) : null}

      {flow === "compose" ? (
        <ComposeDialog
          draft={draft}
          onChange={setDraft}
          onClose={() => setFlow("closed")}
          onNext={startPlacement}
        />
      ) : null}
      {infoOpen ? <InfoDialog onClose={() => setInfoOpen(false)} /> : null}
      {reportPost ? (
        <ReportDialog
          post={reportPost}
          onClose={() => setReportPost(null)}
          onReported={handleReported}
        />
      ) : null}
      {deletePost ? (
        <AdminDeleteDialog
          post={deletePost}
          deleting={deleting}
          error={deleteError}
          onClose={() => {
            if (!deleting) setDeletePost(null);
          }}
          onConfirm={() => void confirmPostDeletion()}
        />
      ) : null}
    </main>
  );
}

function PenIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <path d="M4 20h4l11-11-4-4L4 16v4Zm10-13 4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatLongDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}時間${minutes}分` : `${minutes}分`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function showTemporaryStatus(
  message: string,
  setter: (message: string | null) => void,
) {
  setter(message);
  window.setTimeout(() => setter(null), 3000);
}
