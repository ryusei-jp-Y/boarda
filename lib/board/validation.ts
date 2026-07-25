import { BOARD_DIMENSIONS, BOARD_LIMITS, PAPER_DIMENSIONS } from "./constants";
import type { PaperColor, PaperSize, ReportReason } from "./types";

export type PostInput = {
  message: string;
  nickname: string;
  color: PaperColor | "";
  size: PaperSize | "";
  x: number;
  y: number;
  idempotencyKey: string;
};

export type PostFieldErrors = {
  message?: string[];
  nickname?: string[];
  color?: string[];
  size?: string[];
  position?: string[];
};

export function countGraphemes(value: string): number {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(value)).length;
  }

  return Array.from(value).length;
}
export function normalizePostInput(input: unknown): PostInput {
  const source = typeof input === "object" && input !== null ? input : {};
  const readString = (key: string) =>
    key in source && typeof source[key as keyof typeof source] === "string"
      ? (source[key as keyof typeof source] as string)
      : "";
  const readNumber = (key: string) =>
    key in source && typeof source[key as keyof typeof source] === "number"
      ? (source[key as keyof typeof source] as number)
      : Number.NaN;

  return {
    message: readString("message").trim(),
    nickname: readString("nickname").trim(),
    color: readString("color") as PaperColor | "",
    size: readString("size") as PaperSize | "",
    x: readNumber("x"),
    y: readNumber("y"),
    idempotencyKey: readString("idempotencyKey"),
  };
}

function normalizeForModeration(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
}

export function getConfiguredNgWords(source?: string): string[] {
  return (source ?? process.env.BOARDA_NG_WORDS ?? "")
    .split(",")
    .map((word) => normalizeForModeration(word.trim()))
    .filter(Boolean);
}

export function validatePostInput(
  input: PostInput,
  ngWords: string[] = [],
): PostFieldErrors {
  const errors: PostFieldErrors = {};
  const messageCount = countGraphemes(input.message);
  const nicknameCount = countGraphemes(input.nickname);

  if (!input.message) {
    errors.message = ["投稿内容を入力してください"];
  } else if (messageCount > BOARD_LIMITS.messageMaxLength) {
    errors.message = ["投稿内容は 200 文字以内で入力してください"];
  }

  if (!input.nickname) {
    errors.nickname = ["ニックネームを入力してください"];
  } else if (nicknameCount > BOARD_LIMITS.nicknameMaxLength) {
    errors.nickname = ["ニックネームは 12 文字以内で入力してください"];
  }

  if (input.color !== "white" && input.color !== "gray") {
    errors.color = ["紙の色を選択してください"];
  }

  if (!(input.size in PAPER_DIMENSIONS)) {
    errors.size = ["紙のサイズを選択してください"];
  } else {
    const dimensions = PAPER_DIMENSIONS[input.size as PaperSize];
    const { edgePadding } = BOARD_DIMENSIONS;
    if (
      !Number.isFinite(input.x) ||
      !Number.isFinite(input.y) ||
      input.x < edgePadding ||
      input.y < edgePadding ||
      input.x + dimensions.width > BOARD_DIMENSIONS.width - edgePadding ||
      input.y + dimensions.height > BOARD_DIMENSIONS.height - edgePadding
    ) {
      errors.position = ["掲示板の内側に投稿する場所を選んでください"];
    }
  }

  if (!/^[0-9a-f-]{36}$/i.test(input.idempotencyKey)) {
    errors.position = ["投稿位置をもう一度選んでください"];
  }

  const normalizedMessage = normalizeForModeration(input.message);
  const normalizedNickname = normalizeForModeration(input.nickname);
  if (ngWords.some((word) => normalizedMessage.includes(word))) {
    errors.message = [
      ...(errors.message ?? []),
      "投稿できない表現が含まれています",
    ];
  }
  if (ngWords.some((word) => normalizedNickname.includes(word))) {
    errors.nickname = [
      ...(errors.nickname ?? []),
      "投稿できない表現が含まれています",
    ];
  }

  return errors;
}

export function validateReportReason(value: unknown): value is ReportReason {
  return ["abusive", "personal_information", "spam", "other"].includes(
    String(value),
  );
}

export function hasFieldErrors(errors: PostFieldErrors): boolean {
  return Object.values(errors).some((messages) => Boolean(messages?.length));
}
