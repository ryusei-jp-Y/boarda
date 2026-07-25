"use client";

/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- the scrollable board is a keyboard-focusable canvas */

import {
  KeyboardEvent,
  PointerEvent,
  RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BOARD_DIMENSIONS, PAPER_DIMENSIONS } from "@/lib/board/constants";
import type { PaperColor, PaperSize, Post } from "@/lib/board/types";
import Minimap, { type ViewportRect } from "./Minimap";
import Paper, { PaperPreview } from "./Paper";

export type PlacementDraft = {
  message: string;
  nickname: string;
  color: PaperColor;
  size: PaperSize;
  x: number;
  y: number;
  saving: boolean;
  idempotencyKey: string;
};

type DragState = {
  pointerId: number;
  clientX: number;
  clientY: number;
  scrollLeft: number;
  scrollTop: number;
  moved: boolean;
};

type TouchPoint = {
  clientX: number;
  clientY: number;
};

type TouchPanState = DragState;

type PinchState = {
  pointerIds: [number, number];
  startDistance: number;
  startZoom: number;
  boardX: number;
  boardY: number;
};

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 1.55;

export default function BoardViewport({
  viewportRef,
  posts,
  newPostId,
  placement,
  isTouchPlacement,
  initialPosition,
  onViewportChange,
  onPlacementMove,
  onPlacementConfirm,
  onReport,
  adminMode,
  onDelete,
}: {
  viewportRef: RefObject<HTMLDivElement | null>;
  posts: Post[];
  newPostId: string | null;
  placement: PlacementDraft | null;
  isTouchPlacement: boolean;
  initialPosition: { left: number; top: number } | null;
  onViewportChange: (viewport: ViewportRect) => void;
  onPlacementMove: (x: number, y: number) => void;
  onPlacementConfirm: () => void;
  onReport: (post: Post) => void;
  adminMode: boolean;
  onDelete: (post: Post) => void;
}) {
  const dragRef = useRef<DragState | null>(null);
  const touchPointsRef = useRef(new Map<number, TouchPoint>());
  const touchPanRef = useRef<TouchPanState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const zoomRef = useRef(1);
  const zoomFrameRef = useRef<number | null>(null);
  const restoredRef = useRef(false);
  const [viewport, setViewport] = useState<ViewportRect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [nowMs, setNowMs] = useState(Date.now());

  function updateViewport() {
    const element = viewportRef.current;
    if (!element) return;
    const currentZoom = zoomRef.current;
    const next = {
      left: element.scrollLeft / currentZoom,
      top: element.scrollTop / currentZoom,
      width: element.clientWidth / currentZoom,
      height: element.clientHeight / currentZoom,
    };
    setViewport(next);
    onViewportChange(next);
    if (placement && isTouchPlacement) {
      const dimensions = PAPER_DIMENSIONS[placement.size];
      onPlacementMove(
        clamp(
          (element.scrollLeft + element.clientWidth / 2) / currentZoom -
            dimensions.width / 2,
          BOARD_DIMENSIONS.edgePadding,
          BOARD_DIMENSIONS.width - dimensions.width - BOARD_DIMENSIONS.edgePadding,
        ),
        clamp(
          (element.scrollTop + element.clientHeight / 2) / currentZoom -
            dimensions.height / 2,
          BOARD_DIMENSIONS.edgePadding,
          BOARD_DIMENSIONS.height - dimensions.height - BOARD_DIMENSIONS.edgePadding,
        ),
      );
    }
  }

  useEffect(() => {
    const element = viewportRef.current;
    if (!element || restoredRef.current || !initialPosition) return;
    restoredRef.current = true;
    const left =
      initialPosition.left >= 0
        ? initialPosition.left
        : (BOARD_DIMENSIONS.width - element.clientWidth) / 2;
    const top =
      initialPosition.top >= 0
        ? initialPosition.top
        : (BOARD_DIMENSIONS.height - element.clientHeight) / 2;
    element.scrollTo({
      left: left * zoomRef.current,
      top: top * zoomRef.current,
    });
    updateViewport();
    // The viewport is restored once after local state becomes available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPosition]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(
    () => () => {
      if (zoomFrameRef.current) window.cancelAnimationFrame(zoomFrameRef.current);
    },
    [],
  );

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const observer = new ResizeObserver(updateViewport);
    observer.observe(element);
    return () => observer.disconnect();
  });

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  });

  const visiblePosts = useMemo(() => {
    const horizontalOverscan = viewport.width || windowSafeWidth();
    const verticalOverscan = viewport.height || windowSafeHeight();
    return posts.filter((post) => {
      const dimensions = PAPER_DIMENSIONS[post.size];
      return (
        post.x + dimensions.width >= viewport.left - horizontalOverscan &&
        post.x <= viewport.left + viewport.width + horizontalOverscan &&
        post.y + dimensions.height >= viewport.top - verticalOverscan &&
        post.y <= viewport.top + viewport.height + verticalOverscan
      );
    });
  }, [posts, viewport]);

  function pointerToPlacement(event: PointerEvent<HTMLDivElement>) {
    const element = viewportRef.current;
    if (!element || !placement) return;
    const rect = element.getBoundingClientRect();
    const dimensions = PAPER_DIMENSIONS[placement.size];
    const currentZoom = zoomRef.current;
    onPlacementMove(
      clamp(
        (element.scrollLeft + event.clientX - rect.left) / currentZoom -
          dimensions.width / 2,
        BOARD_DIMENSIONS.edgePadding,
        BOARD_DIMENSIONS.width - dimensions.width - BOARD_DIMENSIONS.edgePadding,
      ),
      clamp(
        (element.scrollTop + event.clientY - rect.top) / currentZoom -
          dimensions.height / 2,
        BOARD_DIMENSIONS.edgePadding,
        BOARD_DIMENSIONS.height - dimensions.height - BOARD_DIMENSIONS.edgePadding,
      ),
    );
  }

  function applyZoom(
    nextZoomValue: number,
    boardX: number,
    boardY: number,
    localX: number,
    localY: number,
  ) {
    const element = viewportRef.current;
    if (!element) return;
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoomValue));
    if (Math.abs(nextZoom - zoomRef.current) < 0.001) return;

    zoomRef.current = nextZoom;
    setZoom(nextZoom);
    if (zoomFrameRef.current) window.cancelAnimationFrame(zoomFrameRef.current);
    zoomFrameRef.current = window.requestAnimationFrame(() => {
      element.scrollLeft = boardX * nextZoom - localX;
      element.scrollTop = boardY * nextZoom - localY;
      updateViewport();
      zoomFrameRef.current = null;
    });
  }

  function beginPinch() {
    const element = viewportRef.current;
    const entries = Array.from(touchPointsRef.current.entries()).slice(0, 2);
    if (!element || entries.length < 2) return;
    const [[firstId, first], [secondId, second]] = entries;
    const rect = element.getBoundingClientRect();
    const localX = (first.clientX + second.clientX) / 2 - rect.left;
    const localY = (first.clientY + second.clientY) / 2 - rect.top;
    pinchRef.current = {
      pointerIds: [firstId, secondId],
      startDistance: Math.max(
        1,
        Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
      ),
      startZoom: zoomRef.current,
      boardX: (element.scrollLeft + localX) / zoomRef.current,
      boardY: (element.scrollTop + localY) / zoomRef.current,
    };
    touchPanRef.current = null;
    setDragging(true);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const element = viewportRef.current;
    if (!element || (event.target as HTMLElement).closest("button, a, input, textarea")) {
      return;
    }
    if (event.pointerType === "touch") {
      event.preventDefault();
      touchPointsRef.current.set(event.pointerId, {
        clientX: event.clientX,
        clientY: event.clientY,
      });
      element.setPointerCapture(event.pointerId);
      if (touchPointsRef.current.size === 1) {
        touchPanRef.current = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          scrollLeft: element.scrollLeft,
          scrollTop: element.scrollTop,
          moved: false,
        };
      } else if (touchPointsRef.current.size === 2) {
        beginPinch();
      }
      return;
    }

    if (event.button !== 0) return;
    if (placement && !isTouchPlacement) {
      pointerToPlacement(event);
      return;
    }
    dragRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      scrollLeft: element.scrollLeft,
      scrollTop: element.scrollTop,
      moved: false,
    };
    element.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const element = viewportRef.current;
    if (!element) return;

    if (event.pointerType === "touch") {
      const point = touchPointsRef.current.get(event.pointerId);
      if (!point) return;
      event.preventDefault();
      touchPointsRef.current.set(event.pointerId, {
        ...point,
        clientX: event.clientX,
        clientY: event.clientY,
      });

      const pinch = pinchRef.current;
      if (pinch) {
        const first = touchPointsRef.current.get(pinch.pointerIds[0]);
        const second = touchPointsRef.current.get(pinch.pointerIds[1]);
        if (!first || !second) return;
        const rect = element.getBoundingClientRect();
        const localX = (first.clientX + second.clientX) / 2 - rect.left;
        const localY = (first.clientY + second.clientY) / 2 - rect.top;
        const distance = Math.hypot(
          first.clientX - second.clientX,
          first.clientY - second.clientY,
        );
        applyZoom(
          pinch.startZoom * (distance / pinch.startDistance),
          pinch.boardX,
          pinch.boardY,
          localX,
          localY,
        );
        return;
      }

      const pan = touchPanRef.current;
      if (!pan || pan.pointerId !== event.pointerId) return;
      const deltaX = event.clientX - pan.clientX;
      const deltaY = event.clientY - pan.clientY;
      if (Math.hypot(deltaX, deltaY) >= 8) {
        pan.moved = true;
        setDragging(true);
      }
      if (pan.moved) {
        element.scrollLeft = pan.scrollLeft - deltaX;
        element.scrollTop = pan.scrollTop - deltaY;
      }
      return;
    }

    if (placement && !isTouchPlacement) {
      pointerToPlacement(event);
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.clientX;
    const deltaY = event.clientY - drag.clientY;
    if (Math.hypot(deltaX, deltaY) >= 8) {
      drag.moved = true;
      setDragging(true);
    }
    if (drag.moved) {
      element.scrollLeft = drag.scrollLeft - deltaX;
      element.scrollTop = drag.scrollTop - deltaY;
    }
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    if (event.pointerType === "touch") {
      touchPointsRef.current.delete(event.pointerId);
      if (pinchRef.current) {
        pinchRef.current = null;
        const remaining = Array.from(touchPointsRef.current.entries())[0];
        const element = viewportRef.current;
        if (remaining && element) {
          const [pointerId, point] = remaining;
          touchPanRef.current = {
            pointerId,
            clientX: point.clientX,
            clientY: point.clientY,
            scrollLeft: element.scrollLeft,
            scrollTop: element.scrollTop,
            moved: true,
          };
        } else {
          touchPanRef.current = null;
          setDragging(false);
        }
        return;
      }
      touchPanRef.current = null;
      setDragging(false);
      return;
    }

    if (placement && !isTouchPlacement) {
      if (!cancelled && !placement.saving) onPlacementConfirm();
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  }

  function handleWheel(event: globalThis.WheelEvent) {
    if (!event.ctrlKey) return;
    event.preventDefault();
    const element = viewportRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    const currentZoom = zoomRef.current;
    applyZoom(
      currentZoom * Math.exp(-event.deltaY * 0.01),
      (element.scrollLeft + localX) / currentZoom,
      (element.scrollTop + localY) / currentZoom,
      localX,
      localY,
    );
  }

  function navigateFromMinimap(boardX: number, boardY: number) {
    const element = viewportRef.current;
    if (!element) return;
    const currentZoom = zoomRef.current;
    const maxLeft = BOARD_DIMENSIONS.width * currentZoom - element.clientWidth;
    const maxTop = BOARD_DIMENSIONS.height * currentZoom - element.clientHeight;
    element.scrollTo({
      left: Math.min(
        Math.max(0, maxLeft),
        Math.max(0, boardX * currentZoom - element.clientWidth / 2),
      ),
      top: Math.min(
        Math.max(0, maxTop),
        Math.max(0, boardY * currentZoom - element.clientHeight / 2),
      ),
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const element = viewportRef.current;
    if (!element) return;
    if (["+", "=", "-"].includes(event.key)) {
      event.preventDefault();
      const currentZoom = zoomRef.current;
      const localX = element.clientWidth / 2;
      const localY = element.clientHeight / 2;
      applyZoom(
        currentZoom * (event.key === "-" ? 0.85 : 1.15),
        (element.scrollLeft + localX) / currentZoom,
        (element.scrollTop + localY) / currentZoom,
        localX,
        localY,
      );
      return;
    }
    const step = event.shiftKey ? 240 : 80;
    const movement: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (event.key in movement) {
      event.preventDefault();
      const [left, top] = movement[event.key];
      element.scrollBy({ left, top });
    }
  }

  return (
    <>
      <div
        ref={viewportRef}
        role="application"
        className={`board-viewport${dragging ? " board-viewport--dragging" : ""}${
          placement ? " board-viewport--placing" : ""
        }`}
        tabIndex={0}
        aria-label="共有掲示板。矢印キー、ドラッグ、ピンチ、またはプラス・マイナスキーで移動・拡大縮小できます"
        onScroll={updateViewport}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => handlePointerEnd(event)}
        onPointerCancel={(event) => handlePointerEnd(event, true)}
      >
        <div
          className="board-canvas-stage"
          style={{
            width: BOARD_DIMENSIONS.width * zoom,
            height: BOARD_DIMENSIONS.height * zoom,
          }}
        >
          <div
            className="board-canvas"
            style={{
              width: BOARD_DIMENSIONS.width,
              height: BOARD_DIMENSIONS.height,
              transform: `scale(${zoom})`,
            }}
          >
            {visiblePosts.map((post) => (
              <Paper
                key={post.id}
                post={post}
                newlyCreated={post.id === newPostId}
                nowMs={nowMs}
                onReport={() => onReport(post)}
                canDelete={adminMode}
                onDelete={() => onDelete(post)}
              />
            ))}
            {placement ? <PaperPreview {...placement} /> : null}
          </div>
        </div>
      </div>
      <Minimap
        posts={posts}
        viewport={viewport}
        onNavigate={navigateFromMinimap}
      />
    </>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function windowSafeWidth() {
  return typeof window === "undefined" ? 1000 : window.innerWidth;
}

function windowSafeHeight() {
  return typeof window === "undefined" ? 800 : window.innerHeight;
}
