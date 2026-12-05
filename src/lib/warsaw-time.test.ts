import test from "node:test";
import assert from "node:assert/strict";
import { getEventSlots, warsawToUtc } from "./warsaw-time";

test("warsawToUtc uses summer time (UTC+2) in July", () => {
  assert.equal(warsawToUtc(2026, 7, 10, 10, 0).toISOString(), "2026-07-10T08:00:00.000Z");
});

test("warsawToUtc uses winter time (UTC+1) in January", () => {
  assert.equal(warsawToUtc(2026, 1, 10, 10, 0).toISOString(), "2026-01-10T09:00:00.000Z");
});

test("warsawToUtc crosses the spring DST boundary", () => {
  assert.equal(warsawToUtc(2026, 3, 28, 12, 0).toISOString(), "2026-03-28T11:00:00.000Z");
  assert.equal(warsawToUtc(2026, 3, 30, 12, 0).toISOString(), "2026-03-30T10:00:00.000Z");
});

test("getEventSlots expands comma-separated showtimes", () => {
  const start = new Date("2026-12-05T12:00:00.000Z");
  const slots = getEventSlots(start, "10:00, 18:30");

  assert.equal(slots.length, 2);
  assert.deepEqual(slots.map((slot) => slot.label), ["10:00", "18:30"]);
  assert.equal(slots[0].start.toISOString(), "2026-12-05T09:00:00.000Z");
  assert.equal(slots[0].allDay, false);
});

test("getEventSlots treats a missing time as an all-day event", () => {
  const slots = getEventSlots(new Date("2026-12-05T12:00:00.000Z"), null);

  assert.equal(slots.length, 1);
  assert.equal(slots[0].allDay, true);
  assert.equal(slots[0].end.getTime() - slots[0].start.getTime(), 86400000);
});

test("getEventSlots keeps overnight ranges on the next day", () => {
  const slots = getEventSlots(new Date("2026-12-05T12:00:00.000Z"), "22:00-01:00");

  assert.equal(slots.length, 1);
  assert.equal(slots[0].start.toISOString(), "2026-12-05T21:00:00.000Z");
  assert.equal(slots[0].end.toISOString(), "2026-12-06T00:00:00.000Z");
});
