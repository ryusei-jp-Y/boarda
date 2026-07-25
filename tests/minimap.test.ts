import assert from "node:assert/strict";
import test from "node:test";
import { minimapPointToBoard } from "../components/board/Minimap";

const rect = { left: 20, top: 10, width: 120, height: 90 };

test("maps minimap points to board coordinates", () => {
  assert.deepEqual(minimapPointToBoard(80, 55, rect), { x: 2000, y: 1500 });
  assert.deepEqual(minimapPointToBoard(20, 10, rect), { x: 0, y: 0 });
  assert.deepEqual(minimapPointToBoard(140, 100, rect), { x: 4000, y: 3000 });
});

test("clamps pointer positions outside the minimap", () => {
  assert.deepEqual(minimapPointToBoard(-50, 200, rect), { x: 0, y: 3000 });
});
