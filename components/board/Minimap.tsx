import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { BOARD_DIMENSIONS, PAPER_DIMENSIONS } from "@/lib/board/constants";
import type { Post } from "@/lib/board/types";

export type ViewportRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export default function Minimap({
  posts,
  viewport,
  onNavigate,
}: {
  posts: Post[];
  viewport: ViewportRect;
  onNavigate: (boardX: number, boardY: number) => void;
}) {
  const dragPointerRef = useRef<number | null>(null);
  const columns = 8;
  const rows = 6;
  const density = Array.from({ length: columns * rows }, () => 0);
  for (const post of posts) {
    const dimensions = PAPER_DIMENSIONS[post.size];
    const column = Math.min(
      columns - 1,
      Math.floor(((post.x + dimensions.width / 2) / BOARD_DIMENSIONS.width) * columns),
    );
    const row = Math.min(
      rows - 1,
      Math.floor(((post.y + dimensions.height / 2) / BOARD_DIMENSIONS.height) * rows),
    );
    density[row * columns + column] += 1;
  }
  const maxDensity = Math.max(1, ...density);

  function navigateFromPointer(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const target = minimapPointToBoard(event.clientX, event.clientY, rect);
    onNavigate(target.x, target.y);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const movement: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (!(event.key in movement)) return;
    event.preventDefault();
    const [horizontal, vertical] = movement[event.key];
    const multiplier = event.shiftKey ? 0.8 : 0.35;
    onNavigate(
      clamp(
        viewport.left + viewport.width / 2 + horizontal * viewport.width * multiplier,
        0,
        BOARD_DIMENSIONS.width,
      ),
      clamp(
        viewport.top + viewport.height / 2 + vertical * viewport.height * multiplier,
        0,
        BOARD_DIMENSIONS.height,
      ),
    );
  }

  return (
    <button
      className="minimap"
      type="button"
      aria-label="掲示板のミニマップ。クリック、ドラッグ、または矢印キーで表示位置を移動できます"
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        dragPointerRef.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        navigateFromPointer(event);
      }}
      onPointerMove={(event) => {
        if (dragPointerRef.current !== event.pointerId) return;
        if (event.pointerType !== "touch" && event.buttons === 0) {
          dragPointerRef.current = null;
          return;
        }
        navigateFromPointer(event);
      }}
      onPointerUp={(event) => {
        if (dragPointerRef.current === event.pointerId) dragPointerRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
      onPointerCancel={(event) => {
        if (dragPointerRef.current === event.pointerId) dragPointerRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
    >
      <div className="minimap__density" aria-hidden="true">
        {density.map((count, index) => (
          <span
            key={index}
            style={{ opacity: count ? 0.08 + (count / maxDensity) * 0.28 : 0 }}
          />
        ))}
      </div>
      <span
        className="minimap__viewport"
        aria-hidden="true"
        style={{
          left: `${(viewport.left / BOARD_DIMENSIONS.width) * 100}%`,
          top: `${(viewport.top / BOARD_DIMENSIONS.height) * 100}%`,
          width: `${Math.min(100, (viewport.width / BOARD_DIMENSIONS.width) * 100)}%`,
          height: `${Math.min(100, (viewport.height / BOARD_DIMENSIONS.height) * 100)}%`,
        }}
      />
    </button>
  );
}

export function minimapPointToBoard(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
) {
  const x = clamp((clientX - rect.left) / rect.width, 0, 1);
  const y = clamp((clientY - rect.top) / rect.height, 0, 1);
  return {
    x: x * BOARD_DIMENSIONS.width,
    y: y * BOARD_DIMENSIONS.height,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
