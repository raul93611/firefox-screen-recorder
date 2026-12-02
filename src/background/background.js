// Event page. Its only job: open or focus the control window.
// All recording state lives in the control page itself.
import { createWindowOpener } from "./window.js";

const opener = createWindowOpener({
  windows: browser.windows,
  session: browser.storage.session,
  action: browser.action,
});

browser.action.onClicked.addListener(() => opener.openOrFocus());
browser.windows.onRemoved.addListener((id) => opener.onWindowRemoved(id));
