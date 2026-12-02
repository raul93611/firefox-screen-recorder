// Small in-memory stand-ins for the browser.* APIs the extension uses.

export function fakeStorageArea(initial = {}) {
  const data = { ...initial };
  return {
    data,
    async get(key) {
      if (typeof key === "string") return key in data ? { [key]: data[key] } : {};
      return { ...data };
    },
    async set(obj) { Object.assign(data, obj); },
    async remove(key) { delete data[key]; },
  };
}

export function fakeWindows({ current = { id: 1, left: 100, top: 50, width: 1200, height: 800 } } = {}) {
  let nextId = 100;
  const open = new Map([[current.id, { ...current, state: "normal" }]]);
  const calls = { create: [], update: [] };
  return {
    open,
    calls,
    async getLastFocused() { return open.get(current.id); },
    async getCurrent() { return open.get(current.id); },
    async get(id) {
      if (!open.has(id)) throw new Error(`Invalid window ID: ${id}`);
      return open.get(id);
    },
    async create(opts) {
      calls.create.push(opts);
      const win = { id: nextId++, ...opts, state: "normal" };
      open.set(win.id, win);
      return win;
    },
    async update(id, info) {
      calls.update.push([id, info]);
      if (!open.has(id)) throw new Error(`Invalid window ID: ${id}`);
      Object.assign(open.get(id), info);
      return open.get(id);
    },
    close(id) { open.delete(id); },
  };
}

export function fakeAction() {
  const state = { text: "", bg: null, fg: null };
  return {
    state,
    async setBadgeText({ text }) { state.text = text; },
    async setBadgeBackgroundColor({ color }) { state.bg = color; },
    async setBadgeTextColor({ color }) { state.fg = color; },
  };
}

// A plain object standing in for a DOM element: enough for applyView().
export function fakeEl() {
  const attrs = {};
  return {
    textContent: "",
    hidden: false,
    disabled: false,
    dataset: {},
    attrs,
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
  };
}

export function fakeEls() {
  const names = ["root", "titleText", "timer", "detail", "folder", "retry", "mic", "both", "primary", "primaryLabel"];
  return Object.fromEntries(names.map((n) => [n, fakeEl()]));
}
