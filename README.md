# Reel – Screen Recorder

A small Firefox extension that records your screen or a window with your microphone and saves a
seekable WebM video to your Downloads folder.

- Record a whole screen or a single window
- Microphone audio, optionally mixed with system audio where your system allows it
- The control window minimizes itself when recording starts, every time
- A **REC** badge and timer on the toolbar button while recording
- Stop, and the video is saved straight to Downloads, with a working seek bar

## Install

Get it from addons.mozilla.org:
**<https://addons.mozilla.org/firefox/addon/3e1be395f69e42478c1f/>**

Requires Firefox 128 or newer.

## How to use

1. Click the Reel button in the toolbar. A small control window opens.
2. Choose **Mic only** or **Mic + system audio**. Reel remembers your choice.
3. Press **Start**, then pick the screen or window to share. The control window minimizes itself.
4. When you're done, open the control window again and press **Stop**. The recording is saved to
   Downloads as `screen-recording-<date>_<time>.webm`. Use **Show in folder** to find it.

Keep the control window open (minimized is fine) while recording: closing it ends the recording.

**On Linux,** system audio is often unavailable. It depends on your desktop's share picker and
PipeWire. When it is, Reel records the microphone only and says so.

## Privacy

Reel collects no data and makes no network requests. Recordings never leave your computer; they
are only written to your Downloads folder. It asks for two permissions: `downloads` (to save the
video) and `storage` (to remember your audio choice).

## Development

No build step: the extension in `src/` is plain JavaScript, HTML and CSS. You need Node.js 18+ only
for the tools.

```sh
npm test             # unit tests (node --test, no dependencies)
npm run lint         # web-ext lint
npm start            # run in a temporary Firefox profile
npm run start:snap   # same, for Firefox installed as a snap
npm run build        # unsigned .zip in web-ext-artifacts/
```

You can also load it by hand: `about:debugging#/runtime/this-firefox` → **Load Temporary
Add-on…** → `src/manifest.json`.

Signing and publishing are described in [DEPLOYMENT.md](DEPLOYMENT.md).

## License

[MIT](LICENSE). Bundled third-party files:

- [fix-webm-duration](https://github.com/yusitnikov/fix-webm-duration) (MIT), which makes the
  saved WebM seekable: `src/vendor/`
- [Manrope](https://github.com/sharanda/manrope) font (SIL Open Font License): `src/fonts/`
