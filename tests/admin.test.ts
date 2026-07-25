import assert from "node:assert/strict";
import test from "node:test";
import {
  createAdminSessionToken,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from "../lib/admin/auth";
import { isPostId, summarizeReasons } from "../lib/admin/moderation";

const SESSION_SECRET = "s".repeat(32);
const NOW = Date.UTC(2026, 6, 22, 0, 0, 0);

test("creates a valid time-limited administrator session", async () => {
  const token = await createAdminSessionToken(SESSION_SECRET, NOW);
  assert.equal(await verifyAdminSessionToken(token, SESSION_SECRET, NOW), true);
  assert.equal(
    await verifyAdminSessionToken(token, SESSION_SECRET, NOW + 8 * 60 * 60 * 1000),
    false,
  );
  assert.equal(
    await verifyAdminSessionToken(`${token}x`, SESSION_SECRET, NOW),
    false,
  );
});

test("compares administrator passwords without accepting near matches", async () => {
  assert.equal(await verifyAdminPassword("correct password", "correct password"), true);
  assert.equal(await verifyAdminPassword("correct password!", "correct password"), false);
});

test("validates post identifiers and summarizes report reasons", () => {
  assert.equal(isPostId("00000000-0000-4000-8000-000000000101"), true);
  assert.equal(isPostId("../posts"), false);
  assert.equal(summarizeReasons(null), "administrator deletion without reports");
  assert.equal(
    summarizeReasons("spam,abusive,spam"),
    "abusive:1,spam:2",
  );
});
