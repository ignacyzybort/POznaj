import test from "node:test";
import assert from "node:assert/strict";
import { happensOn } from "./plan";

const event = (startDate: string, endDate: string) => ({ startDate, endDate });

test("a single-day event happens only on that day", () => {
  const ev = event("2026-12-10T19:00:00", "2026-12-10T23:00:00");

  assert.equal(happensOn(ev, new Date(2026, 11, 10)), true);
  assert.equal(happensOn(ev, new Date(2026, 11, 9)), false);
  assert.equal(happensOn(ev, new Date(2026, 11, 11)), false);
});

test("a multi-day event stays visible on start, middle and end days", () => {
  const ev = event("2026-12-01T12:00:00", "2026-12-20T12:00:00");

  assert.equal(happensOn(ev, new Date(2026, 11, 1)), true);
  assert.equal(happensOn(ev, new Date(2026, 11, 10)), true);
  assert.equal(happensOn(ev, new Date(2026, 11, 20)), true);
  assert.equal(happensOn(ev, new Date(2026, 10, 30)), false);
  assert.equal(happensOn(ev, new Date(2026, 11, 21)), false);
});

test("a missing endDate falls back to the start day", () => {
  const ev = event("2026-12-10T10:00:00", "");

  assert.equal(happensOn(ev, new Date(2026, 11, 10)), true);
  assert.equal(happensOn(ev, new Date(2026, 11, 11)), false);
});

test("an event spanning a month boundary includes the boundary days", () => {
  const ev = event("2026-11-28T12:00:00", "2026-12-02T12:00:00");

  assert.equal(happensOn(ev, new Date(2026, 10, 28)), true);
  assert.equal(happensOn(ev, new Date(2026, 11, 1)), true);
  assert.equal(happensOn(ev, new Date(2026, 11, 2)), true);
  assert.equal(happensOn(ev, new Date(2026, 10, 27)), false);
  assert.equal(happensOn(ev, new Date(2026, 11, 3)), false);
});
