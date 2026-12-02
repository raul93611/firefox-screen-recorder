// The recording controller. The control page owns all recording state; this
// module holds it, and resets it fully after every recording.
//
// Every browser/media API is injected so the flow can be unit-tested.
import { AUDIO_BOTH, saveAudioMode } from "./settings.js";
import { isBusy } from "./phases.js";
import { buildFilename } from "./format.js";

const TIMESLICE_MS = 1000;
const VIDEO_BPS = 5_000_000; // high for screen content; ~2 GB/h worst case, held in memory
const AUDIO_BPS = 192_000;
const MIME_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
const RED = "#E5484D";

const MIC_ERROR = {
  title: "Microphone unavailable",
  detail: "Check Firefox permissions, then press Start.",
};
const saveError = (detail) => ({ title: "Couldn’t save recording", detail });
const isUnsupported = (e) => e?.name === "TypeError" || e?.name === "NotSupportedError";

export function createRecorder(deps) {
  const {
    mediaDevices, MediaRecorder, AudioContext, MediaStream, browser,
    windowId, fixDuration, now, setInterval, clearInterval,
    createObjectURL, revokeObjectURL, onChange = () => {},
  } = deps;

  const state = {
    phase: "ready", // ready | starting | recording | saving | saved | savefail | empty | error
    audioMode: deps.audioMode,
    elapsedMs: 0,
    audioNote: null, // mic | both | fallback
    error: null, // { title, detail }
    savedFilename: null,
  };

  let session = null; // the live recording: streams, recorder, chunks…
  let pending = null; // { blob, filename } until the download completes
  let downloadId = null;
  const inflight = new Map(); // download id → { url, item }

  const set = (patch) => {
    Object.assign(state, patch);
    onChange({ ...state });
  };

  // Badge colours never change: set them once. The badge is decoration, so
  // its calls are never awaited and never allowed to break a recording.
  const quiet = (p) => Promise.resolve(p).catch(() => {});
  quiet(browser.action.setBadgeBackgroundColor({ color: RED }));
  quiet(browser.action.setBadgeTextColor?.({ color: "#FFFFFF" }));
  const badge = (text) => quiet(browser.action.setBadgeText({ text }));

  const stopTracks = (...streams) => {
    for (const s of streams) s?.getTracks().forEach((t) => t.stop());
  };

  // ---- Start --------------------------------------------------------------

  function displayConstraints(withAudio) {
    // No size constraint: Firefox captures at the source's native resolution.
    return { video: { frameRate: { ideal: 30 } }, audio: withAudio };
  }

  function start() {
    if (isBusy(state.phase)) return Promise.resolve();
    const wantSystem = state.audioMode === AUDIO_BOTH;
    // Must run synchronously inside the click handler: it needs the user gesture.
    let display;
    try {
      display = mediaDevices.getDisplayMedia(displayConstraints(wantSystem));
    } catch (e) {
      display = Promise.reject(e);
    }
    pending = null; // a new recording discards an unsaved one
    set({ phase: "starting", error: null, elapsedMs: 0, audioNote: null, savedFilename: null });
    return begin(display, wantSystem);
  }

  async function begin(displayPromise, wantSystem) {
    let display;
    try {
      display = await displayPromise.catch((e) => {
        // Display audio isn't supported here: try once more, video only.
        if (wantSystem && isUnsupported(e)) return mediaDevices.getDisplayMedia(displayConstraints(false));
        throw e;
      });
    } catch (e) {
      return startFailed(e);
    }

    let mic;
    try {
      mic = await mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      stopTracks(display);
      return set({ phase: "error", error: MIC_ERROR });
    }

    const video = display.getVideoTracks()[0];
    const systemAudio = wantSystem ? display.getAudioTracks()[0] : null;
    const micTrack = mic.getAudioTracks()[0];
    let ctx = null;
    let audioTrack = micTrack;
    if (systemAudio) {
      ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      ctx.createMediaStreamSource(new MediaStream([systemAudio])).connect(dest);
      ctx.createMediaStreamSource(new MediaStream([micTrack])).connect(dest);
      audioTrack = dest.stream.getAudioTracks()[0];
    }
    const recorded = new MediaStream([video, audioTrack]);
    const mimeType = MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";

    const s = { display, mic, ctx, recorded, chunks: [], startedAt: 0, timer: null };
    s.done = new Promise((resolve) => { s.resolveDone = resolve; });
    try {
      s.recorder = new MediaRecorder(recorded, {
        mimeType, videoBitsPerSecond: VIDEO_BPS, audioBitsPerSecond: AUDIO_BPS,
      });
      s.recorder.ondataavailable = (e) => { if (e.data?.size) s.chunks.push(e.data); };
      s.recorder.onerror = () => stop();
      s.recorder.onstop = () => finish(s);
      s.recorder.start(TIMESLICE_MS);
    } catch (e) {
      release(s);
      return startFailed(e);
    }

    // Firefox's own "Stop sharing" ends the video track: treat it as Stop.
    video.onended = () => stop();

    session = s;
    s.startedAt = now();
    s.filename = buildFilename(new Date(s.startedAt));
    s.timer = setInterval(() => {
      const elapsedMs = now() - s.startedAt;
      // Re-render only when the displayed second changes.
      if (Math.floor(elapsedMs / 1000) !== Math.floor(state.elapsedMs / 1000)) set({ elapsedMs });
    }, 500);
    set({
      phase: "recording",
      audioNote: systemAudio ? "both" : wantSystem ? "fallback" : "mic",
    });
    badge("REC");
    // Minimize from the page itself, on every Start. Never through the background.
    try {
      await browser.windows.update(await windowId, { state: "minimized" });
    } catch {
      // Not fatal: the recording runs either way.
    }
  }

  function startFailed(e) {
    if (e?.name === "NotAllowedError" || e?.name === "AbortError") {
      // The user cancelled the share picker: back to Ready, no error.
      return set({ phase: "ready", error: null });
    }
    set({
      phase: "error",
      error: { title: "Couldn’t start recording", detail: e?.message || String(e) },
    });
  }

  // ---- Stop & save --------------------------------------------------------

  function stop() {
    const s = session;
    if (!s || state.phase !== "recording") return s?.done ?? Promise.resolve();
    set({ phase: "saving" });
    try {
      if (s.recorder.state !== "inactive") s.recorder.stop();
      else finish(s);
    } catch {
      finish(s);
    }
    return s.done;
  }

  function release(s) {
    stopTracks(s.display, s.mic, s.recorded);
    s.ctx?.close().catch(() => {});
  }

  async function finish(s) {
    if (s.finished) return s.done;
    s.finished = true;
    try {
      await finalize(s);
    } finally {
      s.resolveDone();
    }
  }

  async function finalize(s) {
    clearInterval(s.timer);
    const duration = now() - s.startedAt;
    release(s);
    session = null;
    badge("");

    if (!s.chunks.length) return set({ phase: "empty", elapsedMs: 0 });
    const blob = await seekableBlob(s.chunks, s.recorder.mimeType || "video/webm", duration);
    s.chunks = [];
    pending = { blob, filename: s.filename };
    await save();
  }

  // Kept in its own function so the unfixed Blob isn't held while saving.
  async function seekableBlob(chunks, type, duration) {
    const raw = new Blob(chunks, { type });
    try {
      return await fixDuration(raw, duration);
    } catch {
      return raw; // unfixable metadata: still save the recording rather than lose it
    }
  }

  async function save() {
    const item = pending;
    if (!item) return;
    set({ phase: "saving", error: null });
    const url = createObjectURL(item.blob);
    let id;
    try {
      id = await browser.downloads.download({ url, filename: item.filename, saveAs: false });
    } catch (e) {
      revokeObjectURL(url);
      return set({ phase: "savefail", error: saveError(e?.message || String(e)) });
    }
    inflight.set(id, { url, item });
    downloadId = id;
    set({ phase: "saved", savedFilename: item.filename, elapsedMs: 0 });
  }

  function onDownloadChanged(delta) {
    const d = inflight.get(delta.id);
    const current = delta.state?.current;
    if (!d || (current !== "complete" && current !== "interrupted")) return;
    inflight.delete(delta.id);
    revokeObjectURL(d.url);
    if (pending !== d.item) return; // a newer recording took over
    if (current === "complete") {
      pending = null; // saved: the Blob can go
    } else if (state.phase === "saved") {
      set({
        phase: "savefail",
        error: saveError(delta.error?.current || "Download interrupted"),
      });
    }
  }
  browser.downloads.onChanged.addListener(onDownloadChanged);

  // ---- Public -------------------------------------------------------------

  return {
    start,
    stop,
    retrySave: () => (state.phase === "savefail" ? save() : Promise.resolve()),
    async showInFolder() {
      if (downloadId != null) await browser.downloads.show(downloadId);
    },
    async setAudioMode(mode) {
      if (isBusy(state.phase)) return;
      set({ audioMode: mode });
      await saveAudioMode(browser.storage.local, mode);
    },
    getState: () => ({ ...state }),
    isRecording: () => state.phase === "recording",
  };
}
