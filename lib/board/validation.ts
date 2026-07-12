import { BOARD_LIMITS } from "./constants";

export type BoardInput = {
  message: string;
  nickname: string | null;
};

export type BoardFieldErrors = {
  message?: string[];
  nickname?: string[];
};

export function normalizeBoardInput(input: unknown): BoardInput {
  const source = typeof input === "object" && input !== null ? input : {};
  const message =
    "message" in source && typeof source.message === "string"
      ? source.message.trim()
      : "";
  const nickname =
    "nickname" in source && typeof source.nickname === "string"
      ? source.nickname.trim()
      : "";

  return {
    message,
    nickname: nickname.length > 0 ? nickname : null,
  };
}

export function getConfiguredNgWords(): string[] {
  return (process.env.BOARDA_NG_WORDS ?? "")
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);
}

export function validateBoardInput(
  input: BoardInput,
  ngWords: string[] = [],
): BoardFieldErrors {
  const errors: BoardFieldErrors = {};
  const haystack = `${input.message}\n${input.nickname ?? ""}`.toLowerCase();

  if (!input.message) {
    errors.message = ["メッセージを入力してください。"];
  } else if (input.message.length > BOARD_LIMITS.messageMaxLength) {
    errors.message = [
      `メッセージは${BOARD_LIMITS.messageMaxLength}文字以内で入力してください。`,
    ];
  }

  if (
    input.nickname !== null &&
    input.nickname.length > BOARD_LIMITS.nicknameMaxLength
  ) {
    errors.nickname = [
      `ニックネームは${BOARD_LIMITS.nicknameMaxLength}文字以内で入力してください。`,
    ];
  }

  if (ngWords.some((word) => haystack.includes(word))) {
    errors.message = [
      ...(errors.message ?? []),
      "使用できない言葉が含まれています。",
    ];
  }

  return errors;
}

export function hasFieldErrors(errors: BoardFieldErrors): boolean {
  return Object.values(errors).some((messages) => messages && messages.length > 0);
}
