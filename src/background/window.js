// Opens the control window, or focuses it if it is already open.
// The event page can be suspended at any time, so the window id lives in
// storage.session, never only in a variable.

export const CONTROL_URL = "control/control.html";
// Outer size: the 360×300 design plus the popup's title and address strips.
// Height keeps a 40px margin over that: the chrome is taller than 80px on some
// window decorations (e.g. snap Firefox on GNOME), which made the page scroll.
export const WIDTH = 380;
export const HEIGHT = 420;
const KEY = "controlWindowId";

export function createWindowOpener({ windows, session, action }) {
  let pending = null; // collapses rapid double clicks into one open

  async function existingWindow() {
    const { [KEY]: id } = await session.get(KEY);
    if (id == null) return null;
    try {
      return await windows.get(id);
    } catch {
      await session.remove(KEY); // closed while we were suspended
      return null;
    }
  }

  async function create() {
    const opts = { url: CONTROL_URL, type: "popup", width: WIDTH, height: HEIGHT };
    try {
      const cur = await windows.getLastFocused();
      if (cur && cur.width != null) {
        opts.left = Math.max(0, cur.left + Math.round((cur.width - WIDTH) / 2));
        opts.top = Math.max(0, cur.top + Math.round((cur.height - HEIGHT) / 2));
      }
    } catch {
      // No focused window to center on: let Firefox place it.
    }
    const win = await windows.create(opts);
    await session.set({ [KEY]: win.id });
    return win;
  }

  async function run() {
    const win = await existingWindow();
    if (!win) return create();
    return windows.update(win.id, { focused: true, state: "normal" });
  }

  return {
    openOrFocus() {
      pending ??= run().finally(() => { pending = null; });
      return pending;
    },
    async onWindowRemoved(windowId) {
      const { [KEY]: id } = await session.get(KEY);
      if (id !== windowId) return;
      await session.remove(KEY);
      // A recording dies with its window: don't leave a stale REC badge behind.
      await action.setBadgeText({ text: "" });
    },
  };
}
