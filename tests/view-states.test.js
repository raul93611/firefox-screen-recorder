import { test } from "node:test";
import assert from "node:assert/strict";
import { viewModel, applyView } from "../src/control/view.js";
import { fakeEls } from "./fakes.js";

const render = (state) => {
  const els = fakeEls();
  applyView(viewModel({ audioMode: "mic", ...state }), els);
  return els;
};

test("applyView: recording shows the timer, a Stop button and a disabled toggle", () => {
  const els = render({ phase: "recording", elapsedMs: 65_000, audioNote: "mic" });
  assert.equal(els.root.dataset.phase, "recording");
  assert.equal(els.timer.hidden, false);
  assert.equal(els.timer.textContent, "01:05");
  assert.equal(els.primary.dataset.mode, "stop");
  assert.equal(els.primaryLabel.textContent, "Stop");
  assert.equal(els.mic.disabled, true);
  assert.equal(els.both.disabled, true);
  assert.equal(els.primary.disabled, false);
});

test("applyView: the system-audio fallback note is emphasised", () => {
  const els = render({ phase: "recording", elapsedMs: 0, audioNote: "fallback" });
  assert.equal(els.root.dataset.emphasis, true);
  assert.equal(els.detail.textContent, "mic only — system audio unavailable");
});

test("applyView: saved shows the filename and Show in folder, hides Retry", () => {
  const els = render({ phase: "saved", savedFilename: "screen-recording-x.webm" });
  assert.equal(els.titleText.textContent, "Saved:");
  assert.equal(els.detail.textContent, "screen-recording-x.webm");
  assert.equal(els.folder.hidden, false);
  assert.equal(els.retry.hidden, true);
  assert.equal(els.mic.disabled, false);
});

test("applyView: save failure shows Retry save and no folder link", () => {
  const els = render({ phase: "savefail", error: { title: "Couldn’t save recording", detail: "Disk full." } });
  assert.equal(els.retry.hidden, false);
  assert.equal(els.folder.hidden, true);
  assert.equal(els.detail.textContent, "Disk full. Keep this window open so it isn’t lost.");
});

test("applyView: saving disables Start and the toggle", () => {
  const els = render({ phase: "saving" });
  assert.equal(els.primary.disabled, true);
  assert.equal(els.mic.disabled, true);
  assert.equal(els.timer.hidden, true);
});

test("applyView: an error keeps Start enabled so the user can try again", () => {
  const els = render({ phase: "error", error: { title: "Microphone unavailable", detail: "Check." } });
  assert.equal(els.titleText.textContent, "Microphone unavailable");
  assert.equal(els.primary.disabled, false);
  assert.equal(els.primaryLabel.textContent, "Start");
});
