# Saved state shows a vertical scrollbar

The control window gets a vertical scrollbar once the "Saved:" filename and "Show in folder" link appear.

**Status:** planned

## Steps to reproduce
1. Open Reel from the toolbar (snap Firefox on Linux).
2. Start a recording, then Stop.
3. The window switches to the Saved state ("Saved:" + filename + "Show in folder").

## Expected
All content fits in the window, no scrollbar, in every phase.

## Actual
A vertical scrollbar appears in the Saved state. Ready/Recording fit.

## Severity
Minor — cosmetic, everything works.

## Investigation
- The window is created at a fixed outer 380×380 (`src/background/window.js:6-8`), assuming the
  popup's title bar + address strip leave 360×300 for content. On snap Firefox/GNOME the chrome is
  evidently taller than 80px.
- The Saved state adds two rows to `.status` (`src/control/control.html:21-22`): the filename
  `.detail` (20px line, `word-break: break-all` so it can wrap to 2 lines) and the `.link` button (24px).
- Height estimate for Saved: padding 40 + wordmark 24 + 3 gaps 36 + status ~95 + segmented 44 +
  primary 56 ≈ 275–295px, which exceeds the real viewport. `.app` is `min-height: 100%`
  (`src/control/control.css:57`), so the page grows and scrolls rather than shrinking.
- Save-failed is likely also affected: it adds a 38px Retry button (`.retry`, margin 6 + height 32).
- No recent changes in this area — present since v1 (`367087f`, `cd60750`).

## Fix Plan
1. Compact the status block so the tallest phases (saved, savefail) fit in ~300px:
   - Saved: put "Show in folder" on the same line as the "Saved:" title (or right-aligned beside it),
     instead of a separate row.
   - Filename: single line, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`
     (drop `break-all` for saved), with the full name in a `title` attribute set by `applyView`
     (`src/control/view.js`).
2. Raise `HEIGHT` in `src/background/window.js` by ~20–40px as a safety margin for different window
   decorations; update the comment.
3. Do **not** use `overflow: hidden` on html/body — on small screens it could clip the Stop button.
4. Tests: add a view test that the saved phase sets the detail's `title` to the full filename;
   manual check in `npm run start:snap` of Saved and Save-failed (light + dark) with no scrollbar.

## Open Questions
- The exact popup chrome height on the user's machine is unknown from code; settle the `HEIGHT`
  bump by trying it in the real window.
- Exact placement of "Show in folder" next to the title is a judgment call; keep it inside the
  360px design width.
