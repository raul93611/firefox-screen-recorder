# PRD — Reel (Firefox screen recorder)

## 1. Overview & problem

Reel is a small Firefox extension that records the screen (or a window) with microphone audio and
saves the result automatically. It replaces the third-party "Screen Recorder" add-on (v0.2.3), which
has two bugs that affect any user, not just one setup:

- **The control window doesn't minimize on the second recording.** Minimize requests go through a
  background port that dies when Firefox suspends the idle event page, and nothing reconnects it.
- **Saving interrupts with an `alert()`**, which raises the window and adds a needless dialog.

Reel does one job well: start, the window gets out of the way, stop, the file is saved, and you can
record again immediately — every time.

## 2. Users

- **One role: a Firefox user on Linux** who records screencasts with their voice. No accounts, no admin.
- v1 is for personal use (signed as unlisted on AMO). It is built to pass AMO review from day one so
  it can be published publicly later without rework.

## 3. Features & acceptance criteria

### F1 — Open the control window
- **User:** clicks the Reel toolbar button.
- **App:** if the control window is already open, focuses it. Otherwise opens a popup window
  (`windows.create({type: "popup"})`, ~360×300, centered on the current window). The window id is
  kept in `browser.storage.session` because the event page can be suspended.
- **Done when:** clicking the button repeatedly never opens a second window, and that still holds
  after the background has been idle for more than 30 s.

### F2 — Choose audio
- **User:** picks **Mic only** (default) or **Mic + system audio** in a segmented toggle.
- **App:** remembers the choice in `browser.storage.local`.
- **Done when:** the choice survives closing the window and restarting Firefox.

### F3 — Start recording
- **User:** clicks **Start**.
- **App:** calls `getDisplayMedia` directly in the click handler, so it keeps the user gesture. Firefox's
  share picker opens and the user chooses a screen or window. For "Mic + system" it requests
  display audio too. It then calls `getUserMedia({audio: true})` for the mic. With two audio tracks, it
  mixes them through an `AudioContext` into one track. It starts a `MediaRecorder` with a 1 s timeslice at
  best quality (native resolution, high bitrate). It then **always minimizes its own window** by calling
  `browser.windows.update(<own window id>, {state: "minimized"})` from the page itself, never through
  the background. It shows a red **REC** badge on the toolbar button and starts the elapsed timer.
- **Status line:** "Recording 00:00" plus a note on audio, e.g. "mic + system" or "mic only (system audio
  unavailable)".
- **Done when:** the window minimizes on every Start, including the 5th Start in a row in the same
  window without reopening it.

### F4 — Stop & save
- **User:** clicks **Stop** (after restoring the window), or clicks Firefox's own "Stop sharing" in the
  sharing bar (`videoTrack.onended`).
- **App:** stops the recorder, stops all tracks, and closes the `AudioContext`. It builds the WebM Blob, fixes
  its duration with `fix-webm-duration`, and saves it with
  `browser.downloads.download({url, filename, saveAs: false})` to the Downloads folder as
  `screen-recording-YYYY-MM-DD_HH-MM-SS.webm`. It revokes the blob URL once the download completes, clears
  the badge, and resets all state. It **never** shows an `alert()` or any dialog.
- **Status line:** "Saved: screen-recording-….webm", followed by a **Show in folder** link
  (`downloads.show(id)`).
- **Done when:** the file appears in Downloads with no dialog, plays in VLC and mpv, and **seeks**
  correctly (the duration is known), and Start works again right away.

### F5 — Recording indicator & timer
- A red "REC" badge on the toolbar button while recording, cleared on stop or error.
- An elapsed timer (mm:ss, or h:mm:ss past one hour) in the status line.

### F6 — Protection against losing a recording
- A `beforeunload` warning when the window is closed while recording.

## 4. Edge cases

| Situation | Behaviour |
|---|---|
| User cancels the share picker | Back to "Ready". No error. Window not minimized. |
| Mic permission denied / no mic | Recording does **not** start. Status: "Microphone unavailable — check Firefox permissions". Any display stream already obtained is stopped. |
| "Mic + system" chosen but the picker provides no audio track | Record with mic only. Status: "System audio not available — recording mic only". |
| User stops sharing from Firefox's sharing bar | Same as Stop: the file is saved normally. |
| Window closed mid-recording | Firefox's "Leave page?" prompt. If confirmed, the recording is lost (accepted). |
| `downloads.download` fails | Status shows the error and a **Retry save** button. The Blob is kept in memory until it saves or a new recording starts. |
| No recorded data (zero chunks) | Status: "Nothing was recorded". Nothing is saved. |
| Long recordings | Chunks are kept in memory. Recordings are always under an hour, so a few hundred MB at most is acceptable. |

## 5. Screens

Only one screen: the **control window** (popup, ~360×300).

- Header: "Reel" wordmark.
- **Status line:** Ready / Recording 00:42 · mic only / Saved: filename.webm / error text.
- **Audio toggle:** Mic only | Mic + system audio (disabled while recording).
- **Primary button:** a large Start / Stop button. It is red when idle (record) and shows a stop square while recording.
- **After saving:** a "Show in folder" link, and a "Retry save" button only on failure.

There is no navigation, and no settings, history, or options page. The extension opens no external pages, ever.

## 6. Brand & UI style

- **Primary:** deep charcoal `#1F2328`. **Accent:** recording red `#E5484D`.
- **UI style:** Minimalism / Swiss. Generous whitespace, strong typographic hierarchy, few colours,
  no ornament. No layout pattern or backdrop modifier.
- Light/dark follows the system setting via `prefers-color-scheme`. There is no toggle.
- Font: Manrope, bundled locally (woff2) with a system-font fallback.
- Toolbar icon: original artwork (a simple record/reel mark). It must not reuse the original add-on's icons.

## 7. Data

Things Reel remembers:
- **Audio choice:** "mic" or "mic+system", in `storage.local`.
- **Control window id:** in `storage.session`, so the toolbar button can focus the existing window.
- During a recording only (in memory, never persisted): the recorded chunks, the start time, the streams,
  the audio context, and the last saved download id.

There are no accounts or logins, no external services, no telemetry, and no network requests at all.

## 8. Stack

This project overrides the global Default Stack (Next.js etc. doesn't apply):
- A Firefox WebExtension, **Manifest V3**, using `background.scripts` (an event page, not a service worker).
- **Vanilla JavaScript, HTML and CSS, with no build step** and no framework or bundler. The files AMO
  reviews are the source files.
- `browser.*` promise APIs.
- **Permissions: `downloads`, `storage` only.** No host permissions.
- `browser_specific_settings.gecko`: id `reel@<owner-domain-or-handle>`, `strict_min_version: "128.0"`,
  `data_collection_permissions: { required: ["none"] }`.
- Vendored dependency: `fix-webm-duration` (MIT), with its licence file included.
- Tooling: `web-ext` via `npx` (`run`, `lint`, `build`, `sign --channel=unlisted`). A `package.json`
  holds only dev scripts.
- Docker, Prisma, NextAuth, Tailwind and shadcn are not used.

## 9. Out of scope (v1)

- MP4 output and in-browser conversion (ffmpeg.wasm). Use `../video-tools/webm2mp4` if needed.
- Quality presets (always best), muting system audio, a theme toggle, a countdown, and pause/resume.
- Custom filenames or subfolders, and `saveAs` prompts.
- A recordings history list.
- Tab-only capture and source pickers beyond Firefox's own picker.
- Streaming chunks to disk or IndexedDB (not needed for recordings under an hour).
- A public AMO listing (later; see Notes).

## 10. Build blockers / prerequisites

- **None for the build.** Development uses `web-ext run` or "Load Temporary Add-on".
- **Signing** (for a permanent install): AMO API keys are already in `.env` as `WEB_EXT_API_KEY` /
  `WEB_EXT_API_SECRET`. The build must create `.env.example` documenting them.
- Firefox is installed as a **snap**, so `web-ext run` may need `--firefox=/snap/bin/firefox` (or a
  documented alternative).

## 11. Notes for a future public release

- Check AMO for a name clash. Display name "Reel – Screen Recorder", short name "Reel".
- It needs a listing description, screenshots and a privacy statement ("collects nothing").

## 12. Decisions

- **Audience:** personal v1, built AMO-ready. The user wants to publish publicly eventually, and building that way now avoids rework.
- **Distribution:** unlisted signed `.xpi` first. It's free and automatic, with no review delay for personal use.
- **Audio:** a Mic-only / Mic+system toggle (option B). It was chosen over always-mix because Linux often doesn't provide system audio, and the status line makes that visible.
- **Quality:** always best, with no setting. The user always wants the best quality.
- **Format:** seekable WebM only. Chosen over ffmpeg.wasm (~30 MB, slow) and native MP4, because the user is happy with WebM.
- **Name:** "Reel" (you decide). The user asked for short and simple.
- **Filename:** `screen-recording-YYYY-MM-DD_HH-MM-SS.webm` in Downloads (you decide). It sorts chronologically and needs no dialog.
- **Minimize:** always on Start, with no option. The user asked for it, and it is the main bug being fixed.
- **Minimize mechanism:** the page minimizes its own window, never through the background. This removes the original's root cause (the dead port).
- **History:** none. The "Saved:" line is enough.
- **Colours:** charcoal `#1F2328` and red `#E5484D` (you decide). Red is the universal REC colour.
- **UI style:** Minimalism / Swiss, with light/dark following the system setting (you decide). It suits a tiny utility window.
- **Stack:** vanilla JS with no build step, chosen over TypeScript. That means simpler AMO review and no tooling.
- **Storage of chunks:** in memory. Recordings are always under an hour.
- **Min Firefox:** 128 (you decide). This covers ESR builds that Linux distros ship.
- **Failed save:** keep the Blob and offer "Retry save" (you decide), so a save failure doesn't lose the recording.
