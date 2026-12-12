import test from "node:test";
import assert from "node:assert/strict";
import {
  displayTitle,
  diversifyFeed,
  isCancelledEvent,
  isWithdrawnTitle,
  isFreeEvent,
  pickFeatured,
  pickWeekend,
  warsawDayKey,
  weekendRange,
  type FeedEventLike,
} from "./feed";

let seq = 0;
function ev(partial: Partial<FeedEventLike> & { category: string }): FeedEventLike {
  seq += 1;
  return {
    id: `e${seq}`,
    title: `Event ${seq}`,
    score: 60,
    startDate: "2026-12-12T19:00:00+01:00",
    endDate: "2026-12-12T21:00:00+01:00",
    ...partial,
  };
}

function maxRun<T extends { category: string }>(items: T[]): number {
  let run = 1;
  let best = 1;
  for (let i = 1; i < items.length; i++) {
    run = items[i].category === items[i - 1].category ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

test("diversifyFeed breaks up a cinema-heavy list", () => {
  const cinema = Array.from({ length: 30 }, () => ev({ category: "Kino" }));
  const culture = Array.from({ length: 30 }, (_, i) =>
    ev({ category: ["Muzyka", "Teatr", "Sztuka", "Warsztaty"][i % 4] }),
  );
  const out = diversifyFeed([...cinema, ...culture]);

  assert.equal(out.length, 60);
  // While the culture queue lasts, no category may clump; the tail is cinema
  // by necessity once only cinema is left.
  assert.ok(maxRun(out.slice(0, 30)) <= 2, `expected max run <= 2, got ${maxRun(out.slice(0, 30))}`);
  assert.ok(out.slice(0, 30).filter((e) => e.category !== "Kino").length >= 20);
});

test("diversifyFeed keeps a category within its share of the first window", () => {
  const cinema = Array.from({ length: 120 }, () => ev({ category: "Kino" }));
  const culture = ["Muzyka", "Teatr", "Sztuka", "Warsztaty"].flatMap((category) =>
    Array.from({ length: 30 }, () => ev({ category })),
  );
  const out = diversifyFeed([...cinema, ...culture], { window: 60, maxShare: 0.45 });
  const cinemaInWindow = out.slice(0, 60).filter((e) => e.category === "Kino").length;

  assert.ok(cinemaInWindow <= 27, `cinema in first 60: ${cinemaInWindow}`);
  assert.equal(out.length, 240);
});

test("diversifyFeed leaves a single-category list untouched", () => {
  const list = Array.from({ length: 5 }, () => ev({ category: "Kino" }));
  assert.deepEqual(
    diversifyFeed(list).map((e) => e.id),
    list.map((e) => e.id),
  );
});

test("withdrawn and sold-out titles are detected but similar words are not", () => {
  assert.equal(isWithdrawnTitle("ODWOŁANY | Techniki wykonywania medali lanych"), true);
  assert.equal(isWithdrawnTitle("Odwołane spotkanie"), true);
  assert.equal(isWithdrawnTitle("BRAK MIEJSC! Blask świąt | Warsztaty"), true);
  assert.equal(isWithdrawnTitle("Wyprzedane pokazy"), true);
  assert.equal(isWithdrawnTitle("Wieczór odwołań i wspomnień"), false);
  assert.equal(isWithdrawnTitle("Koncert"), false);
});

test("isCancelledEvent catches cancellations announced only in the description", () => {
  assert.equal(
    isCancelledEvent({
      title: "Obywatele Republiki",
      description: "Wydarzenie zostało odwołane.\n\n25 lat temu...",
    }),
    true
  );
  assert.equal(
    isCancelledEvent({ title: "Koncert", description: "W razie odwołania zwracamy bilety." }),
    false
  );
  assert.equal(isCancelledEvent({ title: "BRAK MIEJSC! Warsztaty", description: null }), true);
  assert.equal(isCancelledEvent({ title: "Kroke", description: "Koncert w Kinie Apollo." }), false);
});

test("displayTitle strips legacy SEO tails and keeps real subtitles", () => {
  assert.equal(displayTitle("Małach | koncert w Poznaniu"), "Małach");
  assert.equal(
    displayTitle("Choinka polska | Wykład Anny Myczkowskiej"),
    "Choinka polska | Wykład Anny Myczkowskiej",
  );
  assert.equal(displayTitle("  Kroke  "), "Kroke");
});

test("isFreeEvent trusts only the price field", () => {
  assert.equal(isFreeEvent({ price: "0 zł" }), true);
  assert.equal(isFreeEvent({ price: "Wstęp wolny" }), true);
  assert.equal(isFreeEvent({ price: "250 zł" }), false);
  assert.equal(isFreeEvent({ price: null }), false);
  assert.equal(isFreeEvent({}), false);
});

test("weekendRange covers Friday to Sunday for every weekday", () => {
  const thursday = new Date("2026-12-10T12:00:00+01:00");
  const friday = new Date("2026-12-11T12:00:00+01:00");
  const sunday = new Date("2026-12-13T12:00:00+01:00");

  for (const now of [thursday, friday, sunday]) {
    const { from, to } = weekendRange(now);
    assert.equal(from, "2026-12-11");
    assert.equal(to, "2026-12-13");
  }
});

test("pickWeekend keeps only events overlapping the weekend", () => {
  const now = new Date("2026-12-10T12:00:00+01:00");
  const saturday = ev({ category: "Muzyka", startDate: "2026-12-12T19:00:00+01:00" });
  const monday = ev({ category: "Teatr", startDate: "2026-12-14T19:00:00+01:00", endDate: "2026-12-14T21:00:00+01:00" });
  const longRun = ev({ category: "Sztuka", startDate: "2026-11-01T12:00:00+01:00", endDate: "2027-02-28T12:00:00+01:00" });
  const cancelled = ev({ category: "Muzyka", title: "ODWOŁANY | Koncert" });

  const picked = pickWeekend([saturday, monday, longRun, cancelled], now);
  const ids = picked.map((e) => e.id);

  assert.ok(ids.includes(saturday.id));
  assert.ok(ids.includes(longRun.id));
  assert.ok(!ids.includes(monday.id));
  assert.ok(!ids.includes(cancelled.id));
});

test("pickFeatured prefers what is on today", () => {
  const now = new Date("2026-12-12T12:00:00+01:00");
  const today = ev({ category: "Teatr", startDate: "2026-12-12T19:00:00+01:00" });
  const nextWeek = ev({ category: "Muzyka", startDate: "2026-12-19T19:00:00+01:00", endDate: "2026-12-19T21:00:00+01:00" });

  const picked = pickFeatured([nextWeek, today], now, 1);
  assert.equal(picked[0].id, today.id);
});

test("warsawDayKey uses the Warsaw calendar day, not UTC", () => {
  assert.equal(warsawDayKey("2026-12-12T23:30:00+01:00"), "2026-12-12");
  assert.equal(warsawDayKey("2026-12-12T00:30:00+01:00"), "2026-12-12");
});
