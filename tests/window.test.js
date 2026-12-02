import { test } from "node:test";
import assert from "node:assert/strict";
import { createWindowOpener, CONTROL_URL } from "../src/background/window.js";
import { fakeStorageArea, fakeWindows, fakeAction } from "./fakes.js";

function setup() {
  const windows = fakeWindows();
  const session = fakeStorageArea();
  const action = fakeAction();
  return { windows, session, action, opener: createWindowOpener({ windows, session, action }) };
}

test("F1: first click opens a popup control window", async () => {
  const { windows, opener } = setup();
  await opener.openOrFocus();
  assert.equal(windows.calls.create.length, 1);
  const opts = windows.calls.create[0];
  assert.equal(opts.type, "popup");
  assert.equal(opts.url, CONTROL_URL);
});

test("F1: the popup is centered on the current window", async () => {
  const { windows, opener } = setup();
  await opener.openOrFocus();
  const { left, top, width, height } = windows.calls.create[0];
  assert.equal(left, 100 + Math.round((1200 - width) / 2));
  assert.equal(top, 50 + Math.round((800 - height) / 2));
});

test("F1: the window id is kept in storage.session", async () => {
  const { session, opener } = setup();
  const win = await opener.openOrFocus();
  assert.equal(session.data.controlWindowId, win.id);
});

test("F1: clicking repeatedly never opens a second window", async () => {
  const { windows, opener } = setup();
  await opener.openOrFocus();
  await opener.openOrFocus();
  await opener.openOrFocus();
  assert.equal(windows.calls.create.length, 1);
});

test("F1: rapid double click (concurrent) opens only one window", async () => {
  const { windows, opener } = setup();
  await Promise.all([opener.openOrFocus(), opener.openOrFocus()]);
  assert.equal(windows.calls.create.length, 1);
});

test("F1: still one window after the event page was suspended (fresh background, same session storage)", async () => {
  const { windows, session, action, opener } = setup();
  const first = await opener.openOrFocus();
  // A suspended event page loses all in-memory state; only storage.session survives.
  const revived = createWindowOpener({ windows, session, action });
  const again = await revived.openOrFocus();
  assert.equal(windows.calls.create.length, 1);
  assert.equal(again.id, first.id);
});

test("F1: an existing (minimized) window is restored and focused", async () => {
  const { windows, opener } = setup();
  const win = await opener.openOrFocus();
  windows.open.get(win.id).state = "minimized";
  await opener.openOrFocus();
  const [id, info] = windows.calls.update.at(-1);
  assert.equal(id, win.id);
  assert.equal(info.focused, true);
  assert.equal(info.state, "normal");
});

test("F1: a stale stored id (window closed) opens a new window", async () => {
  const { windows, session, opener } = setup();
  session.data.controlWindowId = 999;
  await opener.openOrFocus();
  assert.equal(windows.calls.create.length, 1);
  assert.notEqual(session.data.controlWindowId, 999);
});

test("F1: closing the control window forgets its id and clears the REC badge", async () => {
  const { session, action, opener } = setup();
  const win = await opener.openOrFocus();
  action.state.text = "REC";
  await opener.onWindowRemoved(win.id);
  assert.equal(session.data.controlWindowId, undefined);
  assert.equal(action.state.text, "");
});

test("F1: closing an unrelated window leaves the stored id alone", async () => {
  const { session, action, opener } = setup();
  const win = await opener.openOrFocus();
  action.state.text = "REC";
  await opener.onWindowRemoved(1);
  assert.equal(session.data.controlWindowId, win.id);
  assert.equal(action.state.text, "REC");
});
