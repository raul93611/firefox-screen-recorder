import { test } from "node:test";
import assert from "node:assert/strict";
import { viewModel, applyView } from "../src/control/view.js";
import { fakeEls } from "./fakes.js";

const ready = (audioMode = "mic") => ({ phase: "ready", audioMode });

test("F2: Mic only is pressed when the mode is mic", () => {
  const vm = viewModel(ready("mic"));
  assert.equal(vm.micPressed, true);
  assert.equal(vm.bothPressed, false);
});

test("F2: Mic + system is pressed when the mode is mic+system", () => {
  const vm = viewModel(ready("mic+system"));
  assert.equal(vm.micPressed, false);
  assert.equal(vm.bothPressed, true);
});

test("F2: the toggle is enabled when idle", () => {
  assert.equal(viewModel(ready()).audioDisabled, false);
});

test("Screen: Ready shows 'Ready' and a Start button", () => {
  const vm = viewModel(ready());
  assert.equal(vm.titleText, "Ready");
  assert.equal(vm.primaryLabel, "Start");
  assert.equal(vm.primaryMode, "start");
  assert.equal(vm.showFolder, false);
  assert.equal(vm.showRetry, false);
});

test("applyView reflects aria-pressed and disabled on the segments", () => {
  const els = fakeEls();
  applyView(viewModel(ready("mic+system")), els);
  assert.equal(els.mic.getAttribute("aria-pressed"), "false");
  assert.equal(els.both.getAttribute("aria-pressed"), "true");
  assert.equal(els.mic.disabled, false);
  assert.equal(els.both.disabled, false);
});

test("applyView writes the status text, phase and button label", () => {
  const els = fakeEls();
  applyView(viewModel(ready()), els);
  assert.equal(els.root.dataset.phase, "ready");
  assert.equal(els.titleText.textContent, "Ready");
  assert.equal(els.primaryLabel.textContent, "Start");
  assert.equal(els.folder.hidden, true);
  assert.equal(els.retry.hidden, true);
  assert.equal(els.detail.hidden, true);
});
