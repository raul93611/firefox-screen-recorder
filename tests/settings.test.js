import { test } from "node:test";
import assert from "node:assert/strict";
import { loadAudioMode, saveAudioMode, AUDIO_MIC, AUDIO_BOTH } from "../src/control/settings.js";
import { fakeStorageArea } from "./fakes.js";

test("F2: Mic only is the default when nothing is stored", async () => {
  assert.equal(await loadAudioMode(fakeStorageArea()), AUDIO_MIC);
});

test("F2: the choice is saved to storage.local and read back (survives restart)", async () => {
  const local = fakeStorageArea();
  await saveAudioMode(local, AUDIO_BOTH);
  assert.equal(local.data.audioMode, "mic+system");
  // A new window / a restarted Firefox reads the same storage.local.
  assert.equal(await loadAudioMode(fakeStorageArea(local.data)), AUDIO_BOTH);
});

test("F2: a corrupt stored value falls back to Mic only", async () => {
  assert.equal(await loadAudioMode(fakeStorageArea({ audioMode: "banana" })), AUDIO_MIC);
});

test("F2: saving an unknown value is refused", async () => {
  const local = fakeStorageArea();
  await assert.rejects(() => saveAudioMode(local, "everything"));
  assert.equal(local.data.audioMode, undefined);
});

test("F2: a storage read failure falls back to Mic only", async () => {
  const broken = { get: async () => { throw new Error("boom"); } };
  assert.equal(await loadAudioMode(broken), AUDIO_MIC);
});
