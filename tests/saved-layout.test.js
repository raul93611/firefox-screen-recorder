// Bug: the Saved state showed a vertical scrollbar (bugs/saved-state-scrollbar.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { viewModel, applyView } from "../src/control/view.js";
import { HEIGHT } from "../src/background/window.js";
import { fakeEls } from "./fakes.js";

const html = readFileSync(new URL("../src/control/control.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/control/control.css", import.meta.url), "utf8");

test("saved: the truncated filename keeps the full name in its title tooltip", () => {
  const els = fakeEls();
  const name = "screen-recording-2026-12-21_10-30-00.webm";
  applyView(viewModel({ audioMode: "mic", phase: "saved", savedFilename: name }), els);
  assert.equal(els.detail.title, name);
});

test("saved: the tooltip is cleared when the next phase shows other detail text", () => {
  const els = fakeEls();
  applyView(viewModel({ audioMode: "mic", phase: "saved", savedFilename: "a.webm" }), els);
  applyView(viewModel({ audioMode: "mic", phase: "starting" }), els);
  assert.equal(els.detail.title, "");
});

test("saved: Show in folder sits on the title row, not on a row of its own", () => {
  const titleRow = html.match(/<div class="status-title">([\s\S]*?)<\/div>/)[1];
  assert.match(titleRow, /id="folder"/);
});

test("saved: the filename is one ellipsised line, never wrapped", () => {
  const rule = css.match(/\[data-phase="saved"\] \.detail\s*\{([^}]*)\}/);
  assert.ok(rule, "a saved-phase .detail rule exists");
  assert.match(rule[1], /white-space:\s*nowrap/);
  assert.match(rule[1], /text-overflow:\s*ellipsis/);
});

test("window: outer height leaves a margin for taller popup chrome", () => {
  assert.ok(HEIGHT >= 400, `HEIGHT ${HEIGHT} should be at least 400`);
});

test("no overflow: hidden on html/body (it could clip Stop on small screens)", () => {
  const rule = css.match(/html, body\s*\{([^}]*)\}/)[1];
  assert.doesNotMatch(rule, /overflow/);
});
