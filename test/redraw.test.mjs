// Regression test: every input that changes the board must redraw the canvas.
// Root cause of "click a cell, nothing happens": openOrChord() mutated cell
// state but never called draw(), so the canvas kept showing the old board.
import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "./harness.mjs";

test("clicking an unopened cell opens it and redraws the board", () => {
  const { ms, frames, click } = load();
  const center = Math.floor(ms.cells.length / 2);
  const before = frames.count;
  click(center);
  assert.equal(ms.state, "playing");
  assert.ok(ms.cells[center].o, "cell should be opened in state");
  assert.ok(frames.count > before, "board must be redrawn after opening a cell");
});

test("opening a second cell mid-game also redraws", () => {
  const { ms, frames, click } = load();
  click(0);
  const target = ms.cells.findIndex((c) => !c.o && !c.m);
  assert.notEqual(target, -1);
  const before = frames.count;
  click(target);
  assert.ok(ms.cells[target].o);
  assert.ok(frames.count > before, "board must be redrawn after opening a cell");
});

test("chording a satisfied number redraws", () => {
  const { ms, frames, click } = load();
  click(0);
  const { cols, rows } = ms.cfg;
  const nb = (i) => {
    const r = Math.floor(i / cols), c = i % cols, out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nr = r + dy, nc = c + dx;
      if ((dx || dy) && nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
    }
    return out;
  };
  // An opened number with at least one closed safe neighbour to reveal.
  const cells = ms.cells;
  const num = cells.findIndex((c, i) => c.o && c.a > 0 &&
    nb(i).some((n) => !cells[n].o && !cells[n].m));
  if (num === -1) return;                    // board fully solved by flood; nothing to chord
  for (const n of nb(num)) if (cells[n].m && !cells[n].f) ms.flag(n);
  const before = frames.count;
  click(num);
  assert.ok(frames.count > before, "board must be redrawn after chording");
});
