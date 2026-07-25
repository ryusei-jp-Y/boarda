import assert from "node:assert/strict";
import test from "node:test";
import {
  derivePaperColor,
  derivePaperSize,
} from "../lib/board/presentation";

test("derives a stable paper color from the idempotency key", () => {
  const key = "00000000-0000-4000-8000-000000000001";
  assert.equal(derivePaperColor(key), derivePaperColor(key));
  assert.notEqual(
    derivePaperColor("00000000-0000-4000-8000-000000000000"),
    derivePaperColor(key),
  );
});

test("chooses paper size from grapheme and line counts", () => {
  assert.equal(derivePaperSize("短い投稿"), "small");
  assert.equal(derivePaperSize("あ".repeat(37)), "medium");
  assert.equal(derivePaperSize("あ".repeat(111)), "large");
  assert.equal(derivePaperSize("1\n2\n3\n4"), "medium");
  assert.equal(derivePaperSize("1\n2\n3\n4\n5\n6\n7"), "large");
});
