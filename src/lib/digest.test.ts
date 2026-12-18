import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWeekendDigest,
  digestEventWhen,
  digestSubject,
  isDigestDay,
  isDigestHour,
  rankWeekendDigestEvents,
  warsawHour,
  weekendLabel,
  type DigestEvent,
} from "./digest";

function event(overrides: Partial<DigestEvent> & { id: string }): DigestEvent {
  return {
    title: `Wydarzenie ${overrides.id}`,
    category: "Kultura",
    score: 50,
    startDate: "2026-12-11T18:00:00.000Z",
    endDate: "2026-12-11T20:00:00.000Z",
    placeName: "CK Zamek",
    district: "Centrum",
    ...overrides,
  };
}

test("the digest only runs on Friday in Warsaw", () => {
  assert.equal(isDigestDay(new Date("2026-12-11T04:00:00.000Z")), true);
  assert.equal(isDigestDay(new Date("2026-12-10T04:00:00.000Z")), false);
  assert.equal(isDigestDay(new Date("2026-12-13T22:00:00.000Z")), false);
});

test("the digest waits for 08:00 Warsaw in both CET and CEST", () => {
  // Winter: 07:00 UTC is 08:00 in Warsaw, 06:00 UTC is still 07:00.
  assert.equal(warsawHour(new Date("2026-12-11T07:00:00.000Z")), 8);
  assert.equal(isDigestHour(new Date("2026-12-11T06:00:00.000Z")), false);
  assert.equal(isDigestHour(new Date("2026-12-11T07:00:00.000Z")), true);
  // Summer: 06:00 UTC is already 08:00 in Warsaw.
  assert.equal(warsawHour(new Date("2026-07-10T06:00:00.000Z")), 8);
  assert.equal(isDigestHour(new Date("2026-07-10T06:00:00.000Z")), true);
  // A delayed runner still sends.
  assert.equal(isDigestHour(new Date("2026-12-11T08:30:00.000Z")), true);
});

test("weekendLabel names the Friday-to-Sunday window", () => {
  assert.equal(weekendLabel(new Date("2026-12-11T12:00:00+01:00")), "11 grudnia – 13 grudnia");
});

test("rankWeekendDigestEvents prefers taste, district and free entries", () => {
  const ranked = rankWeekendDigestEvents(
    [
      event({ id: "cinema", category: "Kino", score: 70 }),
      event({ id: "music", category: "Muzyka", score: 50 }),
      event({ id: "free-workshop", category: "Warsztaty", score: 50, price: "Wstęp wolny" }),
      event({ id: "saved", category: "Muzyka", score: 90 }),
      event({ id: "other-district", category: "Teatr", score: 50, district: "Grunwald" }),
    ],
    {
      categories: ["Muzyka", "Warsztaty"],
      district: "Centrum",
      savedIds: new Set(["saved"]),
    },
    4
  );

  const ids = ranked.map((row) => row.id);
  assert.equal(ids.includes("saved"), false);
  assert.equal(ids[0], "free-workshop");
  assert.equal(ids[1], "music");
  assert.ok(ids.includes("cinema"));
  assert.equal(ids.length, 4);
});

test("rankWeekendDigestEvents drops withdrawn titles", () => {
  const ranked = rankWeekendDigestEvents(
    [
      event({ id: "off", title: "ODWOŁANY | Koncert", score: 99 }),
      event({ id: "fine", score: 10 }),
    ],
    { categories: [], savedIds: new Set() }
  );
  assert.deepEqual(ranked.map((row) => row.id), ["fine"]);
});

test("digestEventWhen keeps the first showtime only", () => {
  const formatted = digestEventWhen(
    event({ id: "x", time: "19:00, 21:00", startDate: "2026-12-11T18:00:00.000Z" })
  );
  assert.match(formatted, /19:00/);
  assert.doesNotMatch(formatted, /21:00/);
});

test("digestEventWhen shows the end date for events that are already running", () => {
  // Friday 08:00 Warsaw. The exhibition opened in October and runs to 8 Feb.
  const now = new Date("2026-12-18T07:00:00.000Z");
  const formatted = digestEventWhen(
    event({
      id: "exhibition",
      startDate: "2026-10-19T12:00:00.000Z",
      endDate: "2027-02-08T12:00:00.000Z",
    }),
    now
  );

  assert.equal(formatted, "Trwa do 8 lut");
  assert.doesNotMatch(formatted, /19 paź/);
});

test("digestEventWhen keeps the start date for events that have not begun", () => {
  const now = new Date("2026-12-18T07:00:00.000Z");
  const formatted = digestEventWhen(
    event({
      id: "tomorrow",
      startDate: "2026-12-19T18:00:00.000Z",
      endDate: "2026-12-19T20:00:00.000Z",
      time: "19:00",
    }),
    now
  );

  assert.equal(formatted, "sob., 19 gru, 19:00");
});

test("digestSubject uses Polish count plurals", () => {
  assert.equal(digestSubject(1), "Weekend w Poznaniu: 1 pomysł");
  assert.equal(digestSubject(3), "Weekend w Poznaniu: 3 pomysły");
  assert.equal(digestSubject(5), "Weekend w Poznaniu: 5 pomysłów");
});

test("buildWeekendDigest renders plans, picks and safe links", () => {
  const content = buildWeekendDigest({
    now: new Date("2026-12-11T12:00:00+01:00"),
    plans: [event({ id: "plan", title: "Mój plan" })],
    picks: [event({ id: "pick", title: "Koncert <script>" })],
    unsubscribeUrl: "https://po-znaj.pl/api/reminders/unsubscribe?token=abc",
    appUrl: "https://po-znaj.pl",
    userName: "Ania",
  });

  assert.match(content.subject, /2 pomysły/);
  assert.match(content.html, /Mój plan/);
  assert.match(content.html, /Koncert &lt;script&gt;/);
  assert.doesNotMatch(content.html, /<script>/);
  assert.match(content.html, /https:\/\/po-znaj\.pl\/event\/pick/);
  assert.match(content.text, /Cześć Ania!/);
  assert.match(content.text, /Nie chcesz już tych wiadomości/);
});

test("buildWeekendDigest labels running picks and plans with their end date", () => {
  const now = new Date("2026-12-18T07:00:00.000Z");
  const ongoing = {
    startDate: "2026-11-13T12:00:00.000Z",
    endDate: "2026-12-21T12:00:00.000Z",
  };
  const content = buildWeekendDigest({
    now,
    plans: [event({ id: "plan", title: "Wielka Fabryka Elfów", ...ongoing })],
    picks: [
      event({
        id: "exhibition",
        title: "POLA BADAWCZE",
        startDate: "2026-12-04T12:00:00.000Z",
        endDate: "2027-01-10T12:00:00.000Z",
      }),
    ],
    unsubscribeUrl: "https://po-znaj.pl/api/reminders/unsubscribe?token=abc",
    appUrl: "https://po-znaj.pl",
  });

  for (const body of [content.html, content.text]) {
    assert.match(body, /Trwa do 21 gru/);
    assert.match(body, /Trwa do 10 sty/);
    assert.doesNotMatch(body, /13 lis/);
    assert.doesNotMatch(body, /4 gru/);
  }
});
