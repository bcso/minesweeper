// Runs the real <script> from index.html in a Node vm against a minimal fake
// DOM. No dependencies.
//  - frames.count: clearRect() calls; draw() calls it exactly once per frame.
//  - timers: setTimeout callbacks are queued; call flushTimers() to run them.
//  - el.handlers[type]: listeners registered on each element.
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

export function load() {
  const frames = { count: 0 };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === "clearRect") return () => { frames.count++; };
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const BOARD = 300;
  function el(id) {
    const handlers = {};
    const cls = new Set(id === "overlay" ? ["hidden"] : []);
    return {
      id, handlers, style: {}, dataset: {}, children: [], textContent: "", innerHTML: "",
      classList: {
        add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c),
        toggle: (c, on = !cls.has(c)) => (on ? cls.add(c) : cls.delete(c), on),
      },
      addEventListener(type, fn) { (handlers[type] ||= []).push(fn); },
      appendChild(c) { this.children.push(c); },
      getContext: () => ctx,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: BOARD, height: BOARD }),
    };
  }
  const els = {};
  const created = [];
  const store = {};
  let timers = new Map(), nextId = 1;
  const document = {
    hidden: false,
    getElementById: (id) => (els[id] ||= el(id)),
    createElement: () => { const e = el("button"); created.push(e); return e; },
    querySelectorAll: (sel) => (sel === "#sizes button" ? created : []),
    addEventListener() {},
  };
  let now = 1e9;
  const sandbox = {
    document, navigator: {},
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    performance: { now: () => (now += 1000) },   // each call is 1s later: no debounce hits
    setTimeout: (fn) => { const id = nextId++; timers.set(id, fn); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: () => 1, clearInterval() {},
  };
  sandbox.window = Object.assign({ devicePixelRatio: 1, addEventListener() {} }, sandbox);
  vm.runInNewContext(script, sandbox);

  const ms = sandbox.window.__ms;
  const canvas = els.board;
  const cellCenter = (i) => {
    const { cols } = ms.cfg, pad = 6, cs = (ms.boardPx - pad * 2) / cols;
    return { clientX: pad + (i % cols + 0.5) * cs, clientY: pad + (Math.floor(i / cols) + 0.5) * cs };
  };
  const fire = (target, type, extra = {}) => {
    const ev = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of target.handlers[type] || []) fn(ev);
    return ev;
  };
  return {
    ms, frames, els, sizeButtons: created,
    click: (i) => fire(canvas, "click", cellCenter(i)),
    fire,
    flushTimers() { const t = timers; timers = new Map(); for (const fn of t.values()) fn(); },
  };
}

export function loseGame(h) {
  h.click(0);
  const mine = h.ms.cells.findIndex((c) => c.m);
  h.click(mine);
  if (h.ms.state !== "lost") throw new Error("expected to lose");
}
