# Deploying Reel

Reel is a Firefox extension with no server, database or build step. "Deploying" means
packaging `src/` and getting it signed by Mozilla so it installs permanently.

## Prerequisites

- Node.js 18+ (only for `npx web-ext`; nothing is installed into the project).
- Firefox 128+.

## Environment

Copy `.env.example` to `.env` and fill in:

| Variable | What it is |
|---|---|
| `WEB_EXT_API_KEY` | AMO JWT issuer (`user:12345678:123`) |
| `WEB_EXT_API_SECRET` | AMO JWT secret |

Generate both at <https://addons.mozilla.org/en-US/developers/addon/api/key/>. They are only
used by `npm run sign`. Never commit `.env`.

## Before the first signing

- **Check the add-on id** in `src/manifest.json` (`browser_specific_settings.gecko.id`, currently
  `reel@raul`). AMO ties it to your account forever once signed, so change it now if you want a
  different one.
- Bump `version` in `src/manifest.json` for every new signed upload (AMO rejects a repeated version).

## Steps

```sh
npm test          # unit tests (node --test)
npm run lint      # web-ext lint — expect 0 errors
npm run sign      # signs as unlisted; the .xpi lands in web-ext-artifacts/
```

Install the signed `.xpi`: drag it onto a Firefox window, or `about:addons` → gear →
"Install Add-on From File…".

`npm run build` produces an unsigned `.zip` (for inspection or a later AMO listed submission).

## Development

```sh
npm run start:snap   # Firefox installed as a snap (this machine)
npm start            # any other Firefox on PATH
```

Or `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on…" → `src/manifest.json`.

## Health check

There is no URL to check. After installing: click the toolbar button → the control window
opens showing **Ready**; record a few seconds → a `screen-recording-….webm` appears in
Downloads and seeks in mpv/VLC.

## Public AMO listing (later)

Check for a name clash with "Reel – Screen Recorder", then write the listing description,
screenshots and a privacy statement ("Reel collects nothing and makes no network requests").
Submit with `npx web-ext sign --channel=listed`.
