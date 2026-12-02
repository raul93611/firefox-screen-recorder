import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { harness, flush } from "./media-fakes.js";
import { viewModel } from "../src/control/view.js";

test("F4: Stop stops the recorder, every track, and closes the AudioContext", async () => {
  const h = harness({ audioMode: "mic+system", displayAudio: true });
  await h.recordOnce();
  assert.equal(h.recorder.state, "inactive");
  const all = [...h.streams.display[0].getTracks(), ...h.streams.mic[0].getTracks(), ...h.audioContext.dest.stream.getTracks()];
  assert.ok(all.every((t) => t.stopped), "all tracks stopped");
  assert.equal(h.audioContext.closed, true);
});

test("F4: the file is saved to Downloads with no dialog (saveAs: false) and the right name", async () => {
  const h = harness();
  await h.recordOnce();
  assert.equal(h.calls.download.length, 1);
  const opts = h.calls.download[0];
  assert.equal(opts.saveAs, false);
  assert.equal(opts.filename, "screen-recording-2026-12-02_18-30-15.webm");
  assert.match(opts.url, /^blob:/);
});

test("F4: the WebM duration is fixed (seekable) before saving", async () => {
  const h = harness();
  await h.recordOnce(5000, ["ab", "cd"]);
  assert.equal(h.calls.fix.length, 1);
  const [blob, ms] = h.calls.fix[0];
  assert.equal(ms, 5000);
  assert.equal(blob.type, "video/webm;codecs=vp9,opus");
  assert.equal(await blob.text(), "abcd");
});

test("F4: if fixing the duration fails, the raw recording is still saved", async () => {
  const h = harness({ fixDuration: async () => { throw new Error("parse"); } });
  await h.recordOnce();
  assert.equal(h.calls.download.length, 1);
  assert.equal(h.rec.getState().phase, "saved");
});

test("F4: status reads 'Saved:' with the filename and a Show in folder link", async () => {
  const h = harness();
  await h.recordOnce();
  const vm = viewModel(h.rec.getState());
  assert.equal(vm.titleText, "Saved:");
  assert.equal(vm.detailText, "screen-recording-2026-12-02_18-30-15.webm");
  assert.equal(vm.showFolder, true);
  assert.equal(vm.showRetry, false);
  assert.equal(vm.primaryLabel, "Start");
});

test("F4: Show in folder calls downloads.show with the saved download id", async () => {
  const h = harness();
  await h.recordOnce();
  await h.rec.showInFolder();
  assert.deepEqual(h.calls.show, [1]);
});

test("F4: the blob URL is revoked once the download completes, not before", async () => {
  const h = harness();
  await h.recordOnce();
  const url = h.calls.download[0].url;
  assert.deepEqual(h.calls.revoked, []);
  h.fireDownload({ id: 1, state: { current: "complete" } });
  assert.deepEqual(h.calls.revoked, [url]);
});

test("F4/F5: the REC badge is cleared and the timer stops on Stop", async () => {
  const h = harness();
  await h.recordOnce();
  assert.equal(h.browser.action.state.text, "");
  assert.equal(h.timerRunning, false);
});

test("Edge: Firefox's 'Stop sharing' saves the file like Stop", async () => {
  const h = harness();
  await h.rec.start();
  h.recorder.emit("x");
  h.streams.display[0].getVideoTracks()[0].end();
  await flush(); await flush();
  assert.equal(h.calls.download.length, 1);
  assert.equal(h.rec.getState().phase, "saved");
});

test("F4: Start works again right away, with fresh state (no chunks carried over)", async () => {
  const h = harness();
  await h.recordOnce(1000, ["first"]);
  await h.recordOnce(1000, ["second"]);
  assert.equal(h.calls.download.length, 2);
  assert.equal(await h.calls.fix[1][0].text(), "second");
  assert.equal(h.calls.fix[1][1], 1000);
});

test("F3: the window minimizes on every Start — 5 in a row in the same window", async () => {
  const h = harness();
  for (let i = 0; i < 5; i++) await h.recordOnce(1000, [`c${i}`]);
  assert.equal(h.calls.update.length, 5);
  assert.ok(h.calls.update.every(([id, info]) => id === 42 && info.state === "minimized"));
});

test("Edge: zero chunks — 'Nothing was recorded', nothing is saved", async () => {
  const h = harness();
  await h.recordOnce(1000, []);
  assert.equal(h.calls.download.length, 0);
  assert.equal(h.rec.getState().phase, "empty");
  assert.equal(viewModel(h.rec.getState()).titleText, "Nothing was recorded");
});

test("Edge: download fails — error shown with Retry save; the Blob is kept", async () => {
  const h = harness({ downloadError: new Error("Disk full") });
  await h.recordOnce();
  const s = h.rec.getState();
  assert.equal(s.phase, "savefail");
  const vm = viewModel(s);
  assert.equal(vm.titleText, "Couldn’t save recording");
  assert.match(vm.detailText, /Disk full/);
  assert.equal(vm.showRetry, true);
  assert.equal(vm.showFolder, false);
  assert.equal(h.calls.revoked.length, 1, "failed URL revoked");
});

test("Edge: Retry save saves the same recording under the same name", async () => {
  const h = harness({ downloadError: new Error("Disk full") });
  await h.recordOnce(5000, ["data"]);
  await h.rec.retrySave();
  assert.equal(h.calls.download.length, 2);
  assert.equal(h.calls.download[1].filename, h.calls.download[0].filename);
  assert.equal(h.rec.getState().phase, "saved");
});

test("Edge: a download interrupted after it started also offers Retry save", async () => {
  const h = harness();
  await h.recordOnce();
  h.fireDownload({ id: 1, state: { current: "interrupted" }, error: { current: "FILE_NO_SPACE" } });
  const s = h.rec.getState();
  assert.equal(s.phase, "savefail");
  assert.match(viewModel(s).detailText, /FILE_NO_SPACE/);
  await h.rec.retrySave();
  assert.equal(h.calls.download.length, 2);
});

test("Edge: starting a new recording discards a failed, unsaved Blob", async () => {
  const h = harness({ downloadError: new Error("Disk full") });
  await h.recordOnce();
  await h.rec.start();
  await h.rec.retrySave(); // no-op: nothing pending
  assert.equal(h.calls.download.length, 1);
});

test("F5: a recorder error clears the REC badge, releases tracks, and saves what it has", async () => {
  const h = harness();
  await h.rec.start();
  h.recorder.emit("x");
  h.recorder.onerror?.({ error: new Error("encoder died") });
  await flush(); await flush();
  assert.equal(h.browser.action.state.text, "");
  assert.ok(h.streams.display[0].getTracks().every((t) => t.stopped));
  assert.equal(h.calls.download.length, 1);
});

test("F4: never uses alert(), confirm() or prompt() anywhere in the extension", async () => {
  const files = (await readdir(new URL("../src", import.meta.url), { recursive: true }))
    .filter((f) => f.endsWith(".js") && !f.startsWith("vendor"));
  for (const f of files) {
    const src = await readFile(new URL(`../src/${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /\b(alert|confirm|prompt)\s*\(/, f);
  }
});
