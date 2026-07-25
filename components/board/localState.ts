import { BOARD_LIMITS } from "@/lib/board/constants";

const STORAGE_KEY = "boarda:v1:local-state";

export type BoardLocalState = {
  version: 1;
  updatedAt: number;
  scrollLeft: number;
  scrollTop: number;
  nickname: string;
  hiddenPostIds: string[];
};

export const DEFAULT_LOCAL_STATE: BoardLocalState = {
  version: 1,
  updatedAt: Date.now(),
  scrollLeft: -1,
  scrollTop: -1,
  nickname: "",
  hiddenPostIds: [],
};

export function loadLocalState(): BoardLocalState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL_STATE;
    const value = JSON.parse(raw) as Partial<BoardLocalState>;
    const isExpired =
      typeof value.updatedAt !== "number" ||
      Date.now() - value.updatedAt >
        BOARD_LIMITS.localStateMaxAgeSeconds * 1000;
    if (
      value.version !== 1 ||
      isExpired ||
      !Number.isFinite(value.scrollLeft) ||
      !Number.isFinite(value.scrollTop) ||
      typeof value.nickname !== "string" ||
      !Array.isArray(value.hiddenPostIds)
    ) {
      window.localStorage.removeItem(STORAGE_KEY);
      return DEFAULT_LOCAL_STATE;
    }

    return {
      version: 1,
      updatedAt: value.updatedAt as number,
      scrollLeft: Math.max(0, value.scrollLeft ?? 0),
      scrollTop: Math.max(0, value.scrollTop ?? 0),
      nickname: value.nickname.slice(0, 80),
      hiddenPostIds: value.hiddenPostIds
        .filter((id): id is string => typeof id === "string")
        .slice(-200),
    };
  } catch {
    return DEFAULT_LOCAL_STATE;
  }
}

export function saveLocalState(state: Omit<BoardLocalState, "updatedAt">) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, updatedAt: Date.now() }),
    );
  } catch {
    // Storage may be unavailable in private browsing. The app remains usable.
  }
}
