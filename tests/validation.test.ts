import assert from "node:assert/strict";
import test from "node:test";
import { BOARD_DIMENSIONS, PAPER_DIMENSIONS } from "../lib/board/constants";
import {
  countGraphemes,
  getConfiguredNgWords,
  normalizePostInput,
  validatePostInput,
} from "../lib/board/validation";

const VALID_IDEMPOTENCY_UUID = "123e4567-e89b-42d3-a456-426614174000";

test("counts a composed emoji as one grapheme", () => {
  assert.equal(countGraphemes("👨‍👩‍👧‍👦"), 1);
  assert.equal(countGraphemes("A🇯🇵"), 2);
});

test("accepts 200 composed emoji as 200 graphemes", () => {
  const input = normalizePostInput({
    message: "👨‍👩‍👧‍👦".repeat(200),
    nickname: "書き手",
    color: "white",
    size: "medium",
    x: 100,
    y: 100,
    idempotencyKey: VALID_IDEMPOTENCY_UUID,
  });
  assert.equal(validatePostInput(input).message, undefined);
});

test("trims outer whitespace and preserves internal line breaks", () => {
  const input = normalizePostInput({
    message: "\n  最初の行\n\n次の行  \n",
    nickname: "  書き手  ",
    color: "white",
    size: "medium",
    x: 100,
    y: 100,
    idempotencyKey: VALID_IDEMPOTENCY_UUID,
  });
  assert.equal(input.message, "最初の行\n\n次の行");
  assert.equal(input.nickname, "書き手");
});

test("requires a nickname and validates grapheme limits", () => {
  const base = normalizePostInput({
    message: "こんにちは",
    nickname: "",
    color: "white",
    size: "medium",
    x: 100,
    y: 100,
    idempotencyKey: VALID_IDEMPOTENCY_UUID,
  });
  assert.deepEqual(validatePostInput(base).nickname, [
    "ニックネームを入力してください",
  ]);

  const longNickname = {
    ...base,
    nickname: "😀".repeat(13),
  };
  assert.deepEqual(validatePostInput(longNickname).nickname, [
    "ニックネームは 12 文字以内で入力してください",
  ]);
});

test("normalizes width, case, spaces, and separators for NG matching", () => {
  const ngWords = getConfiguredNgWords("ＮＧＷＯＲＤ");
  const input = normalizePostInput({
    message: "n-g word",
    nickname: "書き手",
    color: "gray",
    size: "small",
    x: 100,
    y: 100,
    idempotencyKey: VALID_IDEMPOTENCY_UUID,
  });
  assert.deepEqual(validatePostInput(input, ngWords).message, [
    "投稿できない表現が含まれています",
  ]);
});

test("keeps every paper and its 24px margin inside the board", () => {
  for (const size of ["small", "medium", "large"] as const) {
    const dimensions = PAPER_DIMENSIONS[size];
    const valid = normalizePostInput({
      message: "端の確認",
      nickname: "書き手",
      color: "white",
      size,
      x: BOARD_DIMENSIONS.width - dimensions.width - BOARD_DIMENSIONS.edgePadding,
      y: BOARD_DIMENSIONS.height - dimensions.height - BOARD_DIMENSIONS.edgePadding,
      idempotencyKey: VALID_IDEMPOTENCY_UUID,
    });
    assert.equal(validatePostInput(valid).position, undefined);

    assert.deepEqual(validatePostInput({ ...valid, x: valid.x + 1 }).position, [
      "掲示板の内側に投稿する場所を選んでください",
    ]);
    assert.deepEqual(validatePostInput({ ...valid, y: 23 }).position, [
      "掲示板の内側に投稿する場所を選んでください",
    ]);
  }
});
