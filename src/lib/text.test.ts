import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyCategory,
  cleanDescription,
  cleanPlaceName,
  cleanTitle,
  dateKeyInWarsaw,
  decodeEntities,
  normalizeTime,
  parseSourceDate,
  timeInWarsaw,
  warsawDate,
} from "./scrapers/text";

test("titles drop ticket, SEO and trailing-date noise", () => {
  assert.equal(cleanTitle("Koncert – Bilety"), "Koncert");
  assert.equal(cleanTitle("Spektakl | koncert w Poznaniu"), "Spektakl");
  assert.equal(cleanTitle("Wystawa – 21.11.2026"), "Wystawa");
});

test("a title made only of a date is rejected", () => {
  assert.equal(cleanTitle("12.05.2026"), "");
});

test("descriptions cut at the first metadata block", () => {
  assert.equal(
    cleanDescription("Data: 2 grudnia 2026 r. Godzina: 9:00 Miejsce: Aula"),
    undefined
  );
  assert.equal(
    cleanDescription("Zapraszamy na spotkanie. Data: 2 grudnia 2026"),
    "Zapraszamy na spotkanie."
  );
});

test("source timestamps are read as Warsaw wall-clock time", () => {
  const parsed = parseSourceDate("2026-12-03T12:00:00Z");
  assert.ok(parsed);
  assert.equal(parsed.allDay, false);
  assert.equal(dateKeyInWarsaw(parsed.date), "2026-12-03");
  assert.equal(timeInWarsaw(parsed.date), "12:00");
});

test("a bare date is all-day and anchored at noon in Warsaw", () => {
  const parsed = parseSourceDate("2026-12-03");
  assert.ok(parsed);
  assert.equal(parsed.allDay, true);
  assert.equal(dateKeyInWarsaw(parsed.date), "2026-12-03");
  assert.equal(timeInWarsaw(parsed.date), "12:00");
});

test("warsawDate keeps the wall clock across summer time", () => {
  assert.equal(timeInWarsaw(warsawDate(2026, 6, 1, 18, 0)), "18:00");
});

test("normalizeTime keeps valid showtimes and drops impossible ones", () => {
  assert.equal(normalizeTime("10:40, 11:40, 25:99"), "10:40, 11:40");
});

test("category keywords prefer a concert in a theatre over the venue", () => {
  assert.equal(classifyCategory("Koncert w Teatrze"), "Muzyka");
  assert.equal(classifyCategory("Warsztaty z ceramiki"), "Warsztaty");
  assert.equal(classifyCategory("Spotkanie"), null);
});

test("place names drop glued addresses", () => {
  assert.equal(cleanPlaceName("Nowe Miejsce, ul. Foo 1"), "Nowe Miejsce");
});

test("entities are decoded, including Polish punctuation", () => {
  assert.equal(decodeEntities("Kino &amp; Bar &#8211; TEST"), "Kino & Bar – TEST");
});
