# Reel — Firefox Screen Recorder

A small Firefox extension (MV3) that records the screen or a window with microphone audio and
auto-saves a seekable WebM to Downloads. It replaces the third-party "Screen Recorder" v0.2.3,
whose control window stops minimizing after the first recording. Full spec: **PRD.md**.

**Status:** PRD written, not built. There is no git repo yet: `git init`, then work on `build/initial`
(never commit to `main`).

## Stack (overrides the global Next.js default)

- WebExtension, Manifest V3, Firefox only, `background.scripts` (an event page, not a service worker).
- Vanilla JS + HTML + CSS, **no build step**, no framework or bundler. `browser.*` promise APIs.
- Permissions: `downloads`, `storage` only. No host permissions, no network requests, no telemetry.
- Vendored: `fix-webm-duration` (MIT) with its licence. Manrope bundled locally as woff2.
- Tooling: `npx web-ext run | lint | build | sign --channel=unlisted`. `package.json` holds only scripts.
- `gecko.strict_min_version: "128.0"`, `data_collection_permissions: {required: ["none"]}`.

## Project structure

_To be filled in after scaffolding._

## Key conventions & decisions

- **Minimize from the page itself:** `browser.windows.update(ownId, {state: "minimized"})` on every
  Start. Never route it through the background. The original's bug: its minimize message went over a
  `runtime.connect` port that dies when Firefox suspends the event page (~30 s) and is never reconnected.
- **Never use `alert()`** or dialogs. All feedback goes in the status line.
- Background only opens or focuses the popup window. The window id lives in `storage.session`.
- The control page owns all recording state, and resets it fully after each recording.
- `getDisplayMedia` is called synchronously in the Start click handler (it needs the user gesture).
- Audio: "Mic only" (default) or "Mic + system", stored in `storage.local`. Mix with an `AudioContext`
  when there are two tracks. If no system audio arrives, record mic only and say so.
- Best quality always (native resolution). Output is WebM only, made seekable before saving.
- Filename: `screen-recording-YYYY-MM-DD_HH-MM-SS.webm`, `saveAs: false`.
- Chunks are kept in memory (recordings are under 1 h). On save failure, keep the Blob and show "Retry save".
- UI: Minimalism / Swiss. Charcoal `#1F2328`, accent red `#E5484D`. Light/dark via `prefers-color-scheme`.
- AMO-ready from day one: original name and icon, no remote code, minimal permissions.

## Features

- F1 Toolbar button opens or focuses the control window — planned
- F2 Audio toggle (mic / mic+system), remembered — planned
- F3 Start: share picker, mic, auto-minimize, REC badge, timer — planned
- F4 Stop & save: seekable WebM to Downloads, "Saved:" line, Show in folder, retry — planned
- F5 REC badge + elapsed timer — planned
- F6 `beforeunload` warning while recording — planned

## Constraints & notes

- Screen capture only works from a visible extension page, so the control window must stay open
  (minimized) while recording.
- Firefox is a **snap** install (profile `~/snap/firefox/common/.mozilla/firefox`). `web-ext run` may
  need `--firefox=/snap/bin/firefox`. On Wayland the share picker goes through the xdg portal.
- System audio capture on Linux depends on the picker or PipeWire and is often unavailable.
- Signing: AMO keys are in `.env` (`WEB_EXT_API_KEY`, `WEB_EXT_API_SECRET`) and documented in
  `.env.example`. Never commit `.env`.
- `reference/screen-recorder-0.2.3/` is the original add-on: third-party, gitignored, for reference
  only. Don't copy it (key files: `data/interface/index.js`, `resources/recorder.js`, `lib/common.js`).
- Before a public AMO release: check for a name clash ("Reel – Screen Recorder"), and write the listing
  and privacy text.
