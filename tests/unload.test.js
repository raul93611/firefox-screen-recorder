import { test } from "node:test";
import assert from "node:assert/strict";
import { guardUnload } from "../src/control/unload.js";

const fakeEvent = () => ({ prevented: false, returnValue: undefined, preventDefault() { this.prevented = true; } });

test("F6: closing the window while recording asks Firefox to warn (beforeunload)", () => {
  const e = fakeEvent();
  guardUnload(e, true);
  assert.equal(e.prevented, true);
  assert.equal(e.returnValue, "");
});

test("F6: closing the window when not recording closes it without a warning", () => {
  const e = fakeEvent();
  guardUnload(e, false);
  assert.equal(e.prevented, false);
  assert.equal(e.returnValue, undefined);
});
