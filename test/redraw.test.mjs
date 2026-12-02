// Regression test: every input that changes the board must redraw the canvas.
// Root cause of "click a cell, nothing happens": openOrChord() mutated cell
// state but never called draw(), so the canvas kept showing the old board.
//
// Runs the real <script> from index.html in a Node vm against a minimal fake
// DOM. The fake 2D context counts clearRect() calls; draw() calls it exactly
// once per frame, so the count tells us whether a redraw happened.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function load() {
  const frames = { count: 0 };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === "clearRect") return () => { frames.count++; };
      return () => {};                       // any other canvas call: no-op
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const BOARD = 300;
  function el(id) {
    const handlers = {};
    return {
      id, handlers, style: {}, dataset: {}, children: [], textContent: "", innerHTML: "",
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(type, fn) { (handlers[type] ||= []).push(fn); },
      appendChild(c) { this.children.push(c); },
      getContext: () => ctx,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: BOARD, height: BOARD }),
    };
  }
  const els = {};
  const store = {};
  const document = {
    hidden: false,
    getElementById: (id) => (els[id] ||= el(id)),
    createElement: () => el("button"),
    querySelectorAll: () => [],
    addEventListener() {},
  };
  const window = { devicePixelRatio: 1, addEventListener() {} };
  const sandbox = {
    document, window, navigator: {},
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    performance: { now: () => 1e9 },        // far from any lastTouchAction
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
  };
  sandbox.window = Object.assign(window, sandbox);
  vm.runInNewContext(script, sandbox);
  const canvas = els.board;
  const ms = window.__ms;
  const cellCenter = (i) => {
    const { cols } = ms.cfg, pad = 6, cs = (ms.boardPx - pad * 2) / cols;
    return { clientX: pad + (i % cols + 0.5) * cs, clientY: pad + (Math.floor(i / cols) + 0.5) * cs };
  };
  const click = (i) => canvas.handlers.click[0]({ ...cellCenter(i), preventDefault() {} });
  return { ms, frames, click };
}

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
