// Fakes for getDisplayMedia / getUserMedia / MediaRecorder / AudioContext,
// plus a harness that builds a recorder controller wired to all of them.
import { createRecorder } from "../src/control/recorder.js";
import { fakeAction, fakeStorageArea } from "./fakes.js";

let trackSeq = 0;
export class FakeTrack {
  constructor(kind, label = kind) {
    this.id = `t${++trackSeq}`;
    this.kind = kind;
    this.label = label;
    this.stopped = false;
    this.onended = null;
  }
  stop() { this.stopped = true; }
  // What Firefox does when the user clicks "Stop sharing".
  end() { this.stopped = true; this.onended?.(); }
}

export class FakeStream {
  constructor(tracks = []) { this.tracks = [...tracks]; }
  getTracks() { return [...this.tracks]; }
  getVideoTracks() { return this.tracks.filter((t) => t.kind === "video"); }
  getAudioTracks() { return this.tracks.filter((t) => t.kind === "audio"); }
}

export class FakeMediaRecorder {
  static instances = [];
  static supported = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  static isTypeSupported(t) { return FakeMediaRecorder.supported.includes(t); }
  constructor(stream, options = {}) {
    this.stream = stream;
    this.options = options;
    this.mimeType = options.mimeType || "video/webm";
    this.state = "inactive";
    this.timeslice = undefined;
    FakeMediaRecorder.instances.push(this);
  }
  start(timeslice) { this.state = "recording"; this.timeslice = timeslice; }
  emit(text) { this.ondataavailable?.({ data: new Blob([text]) }); }
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    queueMicrotask(() => { this.ondataavailable?.({ data: new Blob([]) }); this.onstop?.(); });
  }
}

export class FakeAudioContext {
  static instances = [];
  constructor() {
    this.closed = false;
    this.sources = [];
    this.dest = { stream: new FakeStream([new FakeTrack("audio", "mixed")]) };
    FakeAudioContext.instances.push(this);
  }
  createMediaStreamDestination() { return this.dest; }
  createMediaStreamSource(stream) {
    const node = { stream, connectedTo: null, connect: (d) => { node.connectedTo = d; } };
    this.sources.push(node);
    return node;
  }
  async close() { this.closed = true; }
}

export const flush = () => new Promise((r) => setTimeout(r, 0));

export function namedError(name, message = name) {
  const e = new Error(message);
  e.name = name;
  return e;
}

/**
 * options.displayAudio: the share picker returns a system-audio track
 * options.displayError / micError: those calls reject with this error
 */
export function harness(options = {}) {
  FakeMediaRecorder.instances = [];
  FakeAudioContext.instances = [];
  const calls = { display: [], user: [], download: [], show: [], update: [], revoked: [], fix: [] };
  const streams = { display: [], mic: [] };
  let clock = options.startTime ?? new Date(2026, 11, 2, 18, 30, 15).getTime();
  let intervalFn = null;
  let downloadSeq = 0;
  const downloadListeners = [];

  const mediaDevices = {
    getDisplayMedia(c) {
      calls.display.push(c);
      if (options.displayError) return Promise.reject(options.displayError);
      if (c.audio && options.displayAudioUnsupported) return Promise.reject(new TypeError("audio not supported"));
      const tracks = [new FakeTrack("video", "screen")];
      if (c.audio && options.displayAudio) tracks.push(new FakeTrack("audio", "system"));
      const s = new FakeStream(tracks);
      streams.display.push(s);
      return Promise.resolve(s);
    },
    getUserMedia(c) {
      calls.user.push(c);
      if (options.micError) return Promise.reject(options.micError);
      const s = new FakeStream([new FakeTrack("audio", "mic")]);
      streams.mic.push(s);
      return Promise.resolve(s);
    },
  };

  const browser = {
    action: fakeAction(),
    storage: { local: fakeStorageArea() },
    windows: { update: async (id, info) => { calls.update.push([id, info]); } },
    downloads: {
      failNext: options.downloadError ?? null,
      async download(opts) {
        calls.download.push(opts);
        if (browser.downloads.failNext) {
          const e = browser.downloads.failNext;
          browser.downloads.failNext = null;
          throw e;
        }
        return ++downloadSeq;
      },
      async show(id) { calls.show.push(id); },
      onChanged: { addListener: (fn) => downloadListeners.push(fn) },
    },
  };

  const changes = [];
  const rec = createRecorder({
    mediaDevices,
    MediaRecorder: FakeMediaRecorder,
    AudioContext: FakeAudioContext,
    MediaStream: FakeStream,
    browser,
    windowId: Promise.resolve(42),
    fixDuration: options.fixDuration ?? (async (blob, ms) => { calls.fix.push([blob, ms]); return blob; }),
    now: () => clock,
    setInterval: (fn) => { intervalFn = fn; return 1; },
    clearInterval: () => { intervalFn = null; },
    createObjectURL: (blob) => `blob:moz-extension://reel/${calls.download.length}-${blob.size}`,
    revokeObjectURL: (url) => calls.revoked.push(url),
    audioMode: options.audioMode ?? "mic",
    onChange: (s) => changes.push(s),
  });

  return {
    rec,
    browser,
    calls,
    streams,
    changes,
    get recorder() { return FakeMediaRecorder.instances.at(-1); },
    get audioContext() { return FakeAudioContext.instances.at(-1); },
    advance(ms) { clock += ms; intervalFn?.(); },
    get timerRunning() { return intervalFn !== null; },
    fireDownload(delta) { downloadListeners.forEach((fn) => fn(delta)); },
    /** start → record some chunks → stop → wait for save */
    async recordOnce(ms = 5000, chunks = ["a", "b"]) {
      await rec.start();
      this.advance(ms);
      chunks.forEach((c) => this.recorder.emit(c));
      await rec.stop();
      await flush();
      await flush();
    },
  };
}
