import { test } from "node:test";
import assert from "node:assert/strict";
import { harness, flush, namedError } from "./media-fakes.js";
import { viewModel } from "../src/control/view.js";

test("F3: getDisplayMedia is called synchronously in start() (keeps the user gesture)", () => {
  const h = harness();
  h.rec.start(); // not awaited on purpose
  assert.equal(h.calls.display.length, 1);
});

test("F3: Mic only does not request display audio", async () => {
  const h = harness({ audioMode: "mic" });
  await h.rec.start();
  assert.equal(h.calls.display[0].audio, false);
  assert.ok(h.calls.display[0].video);
});

test("F3: Mic + system requests display audio too", async () => {
  const h = harness({ audioMode: "mic+system", displayAudio: true });
  await h.rec.start();
  assert.equal(h.calls.display[0].audio, true);
});

test("F3: the mic is requested with getUserMedia({audio: true}) after the picker", async () => {
  const h = harness();
  await h.rec.start();
  assert.equal(h.calls.user.length, 1);
  assert.equal(h.calls.user[0].audio, true);
});

test("F3: Mic only records the screen video plus the mic track, without an AudioContext", async () => {
  const h = harness({ audioMode: "mic" });
  await h.rec.start();
  const tracks = h.recorder.stream.getTracks();
  assert.deepEqual(tracks.map((t) => t.label), ["screen", "mic"]);
  assert.equal(h.audioContext, undefined);
  assert.equal(h.rec.getState().audioNote, "mic");
});

test("F3: Mic + system mixes both tracks through an AudioContext into one track", async () => {
  const h = harness({ audioMode: "mic+system", displayAudio: true });
  await h.rec.start();
  const ctx = h.audioContext;
  assert.ok(ctx);
  assert.deepEqual(ctx.sources.map((s) => s.stream.getTracks()[0].label).sort(), ["mic", "system"]);
  assert.ok(ctx.sources.every((s) => s.connectedTo === ctx.dest));
  const audio = h.recorder.stream.getAudioTracks();
  assert.equal(audio.length, 1);
  assert.equal(audio[0].label, "mixed");
  assert.equal(h.rec.getState().audioNote, "both");
});

test("F3/edge: Mic + system with no system audio from the picker records mic only and says so", async () => {
  const h = harness({ audioMode: "mic+system", displayAudio: false });
  await h.rec.start();
  assert.equal(h.audioContext, undefined);
  assert.deepEqual(h.recorder.stream.getAudioTracks().map((t) => t.label), ["mic"]);
  assert.equal(h.rec.getState().audioNote, "fallback");
  const vm = viewModel(h.rec.getState());
  assert.match(vm.detailText, /system audio unavailable/);
  assert.equal(vm.detailEmphasis, true);
});

test("F3/edge: if the picker rejects display audio as unsupported, retry video-only and fall back", async () => {
  const h = harness({ audioMode: "mic+system", displayAudioUnsupported: true });
  await h.rec.start();
  assert.deepEqual(h.calls.display.map((c) => c.audio), [true, false]);
  assert.equal(h.rec.getState().phase, "recording");
  assert.equal(h.rec.getState().audioNote, "fallback");
});

test("F3: MediaRecorder starts with a 1 s timeslice, WebM, high bitrate", async () => {
  const h = harness();
  await h.rec.start();
  assert.equal(h.recorder.timeslice, 1000);
  assert.equal(h.recorder.state, "recording");
  assert.match(h.recorder.options.mimeType, /^video\/webm/);
  assert.ok(h.recorder.options.videoBitsPerSecond >= 4_000_000);
});

test("F3: the page minimizes its own window on Start", async () => {
  const h = harness();
  await h.rec.start();
  assert.deepEqual(h.calls.update, [[42, { state: "minimized" }]]);
});

test("F3/F5: a red REC badge is shown on the toolbar button", async () => {
  const h = harness();
  await h.rec.start();
  assert.equal(h.browser.action.state.text, "REC");
  assert.equal(h.browser.action.state.bg, "#E5484D");
});

test("F3/F5: status reads 'Recording 00:00 · mic only' and the timer advances", async () => {
  const h = harness();
  await h.rec.start();
  let vm = viewModel(h.rec.getState());
  assert.equal(vm.titleText, "Recording");
  assert.equal(vm.timerText, "00:00");
  assert.equal(vm.detailText, "mic only");
  h.advance(42_000);
  vm = viewModel(h.rec.getState());
  assert.equal(vm.timerText, "00:42");
});

test("F3: status note says 'mic + system' when both are mixed", async () => {
  const h = harness({ audioMode: "mic+system", displayAudio: true });
  await h.rec.start();
  assert.equal(viewModel(h.rec.getState()).detailText, "mic + system");
});

test("Screen: while recording the toggle is disabled and the button is a red Stop", async () => {
  const h = harness();
  await h.rec.start();
  const vm = viewModel(h.rec.getState());
  assert.equal(vm.audioDisabled, true);
  assert.equal(vm.primaryMode, "stop");
  assert.equal(vm.primaryLabel, "Stop");
});

test("Screen: while the share picker is open, Start and the toggle are disabled", () => {
  const h = harness();
  h.rec.start();
  const vm = viewModel(h.rec.getState());
  assert.equal(vm.primaryDisabled, true);
  assert.equal(vm.audioDisabled, true);
});

test("F3: a second Start while starting is ignored", async () => {
  const h = harness();
  h.rec.start();
  h.rec.start();
  await flush();
  assert.equal(h.calls.display.length, 1);
});

test("Edge: cancelling the share picker returns to Ready with no error and no minimize", async () => {
  const h = harness({ displayError: namedError("NotAllowedError") });
  await h.rec.start();
  const s = h.rec.getState();
  assert.equal(s.phase, "ready");
  assert.equal(s.error, null);
  assert.equal(h.calls.user.length, 0);
  assert.equal(h.calls.update.length, 0);
  assert.equal(h.browser.action.state.text, "");
});

test("Edge: mic denied — recording does not start, display stream is stopped, status explains", async () => {
  const h = harness({ micError: namedError("NotAllowedError") });
  await h.rec.start();
  const s = h.rec.getState();
  assert.equal(s.phase, "error");
  assert.equal(h.recorder, undefined);
  assert.ok(h.streams.display[0].getTracks().every((t) => t.stopped));
  assert.equal(h.calls.update.length, 0);
  assert.equal(h.browser.action.state.text, "");
  const vm = viewModel(s);
  assert.equal(vm.titleText, "Microphone unavailable");
  assert.match(vm.detailText, /Firefox permissions/);
});

test("Edge: no mic at all (NotFoundError) is treated the same as denied", async () => {
  const h = harness({ micError: namedError("NotFoundError") });
  await h.rec.start();
  assert.equal(viewModel(h.rec.getState()).titleText, "Microphone unavailable");
});

test("Edge: any other picker failure shows an error, not a dialog", async () => {
  const h = harness({ displayError: namedError("NotReadableError", "Device busy") });
  await h.rec.start();
  const vm = viewModel(h.rec.getState());
  assert.equal(h.rec.getState().phase, "error");
  assert.equal(vm.titleText, "Couldn’t start recording");
  assert.match(vm.detailText, /Device busy/);
});

test("F2: the audio mode cannot change while recording", async () => {
  const h = harness({ audioMode: "mic" });
  await h.rec.start();
  await h.rec.setAudioMode("mic+system");
  assert.equal(h.rec.getState().audioMode, "mic");
});

test("F2: setAudioMode persists the choice when idle", async () => {
  const h = harness({ audioMode: "mic" });
  await h.rec.setAudioMode("mic+system");
  assert.equal(h.rec.getState().audioMode, "mic+system");
  assert.equal(h.browser.storage.local.data.audioMode, "mic+system");
});
