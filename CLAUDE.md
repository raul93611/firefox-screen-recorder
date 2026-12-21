# Reel — Firefox Screen Recorder

A small Firefox extension (MV3) that records the screen or a window with microphone audio and
auto-saves a seekable WebM to Downloads. It replaces the third-party "Screen Recorder" v0.2.3,
whose control window stops minimizing after the first recording. Production steps: **DEPLOYMENT.md**.

**Status:** v1 built on `build/initial` (F1–F6). Not yet tried by hand in Firefox, not yet signed.

## Stack (overrides the global Next.js default)

- WebExtension, Manifest V3, Firefox only, `background.scripts` + `"type": "module"` (an event page).
- Vanilla JS (ES modules) + HTML + CSS, **no build step**, no framework or bundler. `browser.*` promise APIs.
- Permissions: `downloads`, `storage` only. No host permissions, no network requests, no telemetry.
- Vendored: `fix-webm-duration` 1.0.6 (MIT) as a classic script → `window.ysFixWebmDuration`.
  Manrope latin variable woff2 (500–800) bundled with its OFL.
- Tooling: `npx web-ext` via npm scripts; `web-ext-config.mjs` sets `sourceDir: "src"`.
  `package.json` holds only scripts (`"type": "module"` for the tests).
- Tests: `npm test` → `node --test "tests/*.test.js"`. No test deps: browser/media APIs are faked.

## Project structure

```
src/                         ← the extension (what AMO reviews)
  manifest.json
  background/background.js   event page: toolbar click → open/focus; window closed → forget id, clear badge
  background/window.js       createWindowOpener() — open-or-focus logic, id in storage.session
  control/control.html|css   the only screen (popup window), light/dark via prefers-color-scheme
  control/control.js         entry: builds the recorder with real APIs, wires DOM events
  control/recorder.js        createRecorder(deps) — all recording state: start/stop/save/retry
  control/view.js            viewModel(state) → applyView(vm, els); pure, DOM-free
  control/settings.js        audio mode (mic | mic+system) in storage.local
  control/format.js          formatElapsed(), buildFilename()
  control/phases.js          isBusy(phase)
  control/unload.js          beforeunload guard
  icons/ fonts/ vendor/
tests/                       node:test; fakes.js (browser APIs), media-fakes.js (harness())
```

## Key conventions & decisions

- **Minimize from the page itself:** `browser.windows.update(ownId, {state: "minimized"})` on every
  Start (`ownId` from `windows.getCurrent()` at page load). Never route it through the background —
  the original's bug was a `runtime.connect` port that died when the event page was suspended.
- **Never use `alert()`** or dialogs (a test scans `src/` for them). All feedback goes in the status line.
- Background only opens/focuses the window. Rapid double clicks share one pending open promise.
  It also clears the REC badge when the control window closes (a recording dies with it).
- The control page sets the badge itself (`browser.action`), no messaging.
- `getDisplayMedia` is called synchronously in `start()` (user gesture). If display audio is rejected
  as unsupported (TypeError/NotSupportedError), it retries once video-only and records "fallback".
- Picker cancel (`NotAllowedError`/`AbortError` from getDisplayMedia) → back to Ready, no error.
  Any getUserMedia failure → "Microphone unavailable", display tracks stopped.
- Audio: mic only → mic track used directly; two tracks → mixed via `AudioContext` destination.
- Recorder: first supported of vp9/vp8/plain WebM, 5 Mbps video, 192 kbps audio, 1 s timeslice.
- Phases: ready | starting | recording | saving | saved | savefail | empty | error. View derives all UI.
- Filename uses the recording's **start** time; Retry save reuses the same name.
- Save: blob URL revoked on `downloads.onChanged` complete/interrupted. "Saved:" shows as soon as
  `download()` resolves; an interrupted download flips to savefail with Retry. The Blob is kept until
  the download completes or a new recording starts.
- UI follows the Claude Design bundle (Ready/Recording/Saved/Error/Fallback/Save-failed, light+dark):
  360×300 content; the window is created at 380×420 outer (popup chrome is >80px on snap/GNOME).
  Saved keeps "Show in folder" on the title row and the filename on one ellipsised line (full name
  in `title`) so the tallest phases fit without a scrollbar. Never `overflow: hidden` on html/body.
- Status copy from the design: fallback note is "mic only — system audio unavailable" (bold).
- Gecko id is `reel@raul` — **confirm before the first signing** (permanent on AMO).
- `web-ext lint`: 0 errors, 2 expected warnings (`data_collection_permissions` predates min 128).

## Features

- F1 Toolbar button opens or focuses the control window — built
- F2 Audio toggle (mic / mic+system), remembered — built
- F3 Start: share picker, mic, auto-minimize, REC badge, timer — built
- F4 Stop & save: seekable WebM to Downloads, "Saved:" line, Show in folder, retry — built
- F5 REC badge + elapsed timer — built
- F6 `beforeunload` warning while recording — built

## Constraints & notes

- Screen capture only works from a visible extension page, so the control window must stay open
  (minimized) while recording.
- Firefox is a **snap** install. Use `npm run start:snap`: it needs `--firefox=/snap/bin/firefox` and a
  profile inside the project (`.web-ext-profile/`, gitignored, absolute path) — snap Firefox can't see
  web-ext's temp profile in `/tmp` ("Profile Missing"), and a relative path is taken as a profile *name*. On Wayland
  the share picker goes through the xdg portal.
- System audio capture on Linux depends on the picker or PipeWire and is often unavailable.
- Signing: AMO keys in `.env` (`WEB_EXT_API_KEY`, `WEB_EXT_API_SECRET`), documented in `.env.example`.
  `npm run sign` sources `.env` itself. Never commit `.env`.
- `reference/screen-recorder-0.2.3/` is the original add-on: third-party, gitignored, reference only.
- Public AMO listing: name checked free. `amo-metadata.json` holds the listing text, `npm run sign:listed`
  submits. MIT `LICENSE`. 1.0.0–1.0.1 signed unlisted; versions are unique across channels.
