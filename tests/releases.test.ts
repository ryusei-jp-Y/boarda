import assert from "node:assert/strict";
import test from "node:test";
import packageJson from "../package.json";
import { CURRENT_VERSION, RELEASE_NOTES } from "../lib/releases";

test("keeps the application version and latest release note in sync", () => {
  assert.equal(CURRENT_VERSION, packageJson.version);
  assert.equal(RELEASE_NOTES[0]?.version, CURRENT_VERSION);
});
