// Control window entry point: builds the recorder with the real browser APIs
// and wires it to the page.
import { loadAudioMode, AUDIO_MIC, AUDIO_BOTH } from "./settings.js";
import { viewModel, applyView } from "./view.js";
import { createRecorder } from "./recorder.js";
import { guardUnload } from "./unload.js";

const $ = (id) => document.getElementById(id);
const els = {
  root: $("app"),
  titleText: $("title-text"),
  timer: $("timer"),
  detail: $("detail"),
  folder: $("folder"),
  retry: $("retry"),
  mic: $("mic"),
  both: $("both"),
  primary: $("primary"),
  primaryLabel: $("primary-label"),
};

const render = (state) => applyView(viewModel(state), els);

const rec = createRecorder({
  mediaDevices: navigator.mediaDevices,
  MediaRecorder,
  AudioContext,
  MediaStream,
  browser,
  windowId: browser.windows.getCurrent().then((w) => w.id),
  fixDuration: (blob, ms) => window.ysFixWebmDuration(blob, ms, { logger: false }),
  now: () => Date.now(),
  setInterval: (fn, ms) => window.setInterval(fn, ms),
  clearInterval: (id) => window.clearInterval(id),
  createObjectURL: (blob) => URL.createObjectURL(blob),
  revokeObjectURL: (url) => URL.revokeObjectURL(url),
  audioMode: await loadAudioMode(browser.storage.local),
  onChange: render,
});

// start() must call getDisplayMedia synchronously, inside this click handler.
els.primary.addEventListener("click", () => (rec.isRecording() ? rec.stop() : rec.start()));
els.mic.addEventListener("click", () => rec.setAudioMode(AUDIO_MIC));
els.both.addEventListener("click", () => rec.setAudioMode(AUDIO_BOTH));
els.folder.addEventListener("click", () => rec.showInFolder());
els.retry.addEventListener("click", () => rec.retrySave());

render(rec.getState());

window.addEventListener("beforeunload", (e) => guardUnload(e, rec.isRecording()));
