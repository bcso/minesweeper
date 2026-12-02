// Regression tests for "Play again doesn't do anything" (on touch devices).
//
// Root cause: buttons had touchstart listeners calling preventDefault(). On a
// touchscreen that cancels the click the browser synthesizes from the tap, and
// the buttons only listen for click, so tapping them did nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { load, loseGame } from "./harness.mjs";

const BUTTON_IDS = ["againBtn", "resetBtn", "flagMode", "overlay"];

test("touchstart on buttons never cancels the tap's click", () => {
  const h = load();
  const targets = [...BUTTON_IDS.map((id) => [id, h.els[id]]),
                   ...h.sizeButtons.map((b) => ["size:" + b.dataset.size, b])];
  for (const [name, el] of targets) {
    const ev = h.fire(el, "touchstart");
    assert.equal(ev.defaultPrevented, false,
      `${name}: touchstart preventDefault() suppresses click on touch devices`);
    assert.ok(el.handlers.click?.length, `${name}: has a click handler`);
  }
});

test("Play again after losing starts a new game and hides the overlay", () => {
  const h = load();
  loseGame(h);
  h.flushTimers();                                   // overlay appears
  assert.equal(h.els.overlay.classList.contains("hidden"), false);
  h.fire(h.els.againBtn, "click");
  assert.equal(h.ms.state, "idle");
  assert.equal(h.ms.cells.some((c) => c.o), false, "board is fresh");
  assert.equal(h.els.overlay.classList.contains("hidden"), true);
});

test("new game started before the loss overlay appears keeps it hidden", () => {
  const h = load();
  loseGame(h);
  h.fire(h.els.resetBtn, "click");                   // reset within the 550ms delay
  h.flushTimers();                                   // stale "show overlay" fires
  assert.equal(h.ms.state, "idle");
  assert.equal(h.els.overlay.classList.contains("hidden"), true,
    "overlay must not pop up over the new game");
});
