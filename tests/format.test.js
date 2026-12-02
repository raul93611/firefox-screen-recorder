import { test } from "node:test";
import assert from "node:assert/strict";
import { formatElapsed, buildFilename } from "../src/control/format.js";

test("F5: timer shows mm:ss under an hour", () => {
  assert.equal(formatElapsed(0), "00:00");
  assert.equal(formatElapsed(42_000), "00:42");
  assert.equal(formatElapsed(42_999), "00:42");
  assert.equal(formatElapsed(59 * 60_000 + 59_000), "59:59");
});

test("F5: timer shows h:mm:ss past one hour", () => {
  assert.equal(formatElapsed(3_600_000), "1:00:00");
  assert.equal(formatElapsed(3_723_000), "1:02:03");
});

test("F5: negative or invalid elapsed time shows 00:00", () => {
  assert.equal(formatElapsed(-5), "00:00");
  assert.equal(formatElapsed(NaN), "00:00");
});

test("F4: filename is screen-recording-YYYY-MM-DD_HH-MM-SS.webm in local time", () => {
  assert.equal(buildFilename(new Date(2026, 11, 2, 18, 30, 15)), "screen-recording-2026-12-02_18-30-15.webm");
  assert.equal(buildFilename(new Date(2027, 0, 5, 7, 4, 9)), "screen-recording-2027-01-05_07-04-09.webm");
});
