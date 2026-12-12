import test from "node:test";
import assert from "node:assert/strict";
import { titleContains, titleSimilarity } from "./scrapers/base";
import { toEvent } from "./scrapers/ckzamek";
import { parseFixture } from "./scrapers/lech-poznan";
import { parseDate } from "./scrapers/opera-poznan";
import { isOutOfTown, venueFromTime } from "./scrapers/filharmonia";

test("dedupe matches Polish and English festival spellings with year suffixes", () => {
  assert.ok(
    titleSimilarity("Poznań Ice Festival", "Ice Festiwal Poznań - 2026") > 0.6
  );
  assert.equal(
    titleContains("Poznań Ice Festival", "Poznań Ice Festival 2026"),
    true
  );
  assert.ok(titleSimilarity("Koncert noworoczny", "Koncert karnawałowy") < 0.6);
});

test("CK Zamek drops closures and editorial programme posts", () => {
  assert.equal(toEvent({ id: 1, title: "Zamek nieczynny", start_date: "2027-01-01" }), null);
  assert.equal(toEvent({ id: 2, title: "Kino nieczynne", start_date: "2027-01-01" }), null);
  assert.equal(
    toEvent({ id: 3, title: "Grudzień 2026 w Zamku. Sprawdź program!", start_date: "2027-01-01" }),
    null
  );
});

test("CK Zamek keeps real events and prefers a concert title over a generic API type", () => {
  const event = toEvent({
    id: 4,
    title: "BETLEJEMSKA OPOWIEŚĆ – koncert świąteczny",
    start_date: "2027-01-02",
    start_time: "18:00:00",
    category: "Edukacja",
    place: "Sala Wielka",
    description: "<p>Chór dziecięcy zaprasza na wieczór kolęd i pastorałek.</p>",
    url: "https://ckzamek.pl/wydarzenia/4-test/",
  });

  assert.ok(event);
  assert.equal(event.category, "Muzyka");
  assert.equal(event.time, "18:00");
  assert.equal(event.placeName, "CK Zamek");
  assert.match(event.description ?? "", /Chór dziecięcy zaprasza/);
  assert.match(event.description ?? "", /Sala: Sala Wielka/);
});

test("Lech fixtures parse dates, times and TBD kick-offs", () => {
  const fixture = parseFixture("13 | 12 | 2026 14:45", ["Cracovia", "- : -", "Lech Poznań"]);
  assert.deepEqual(fixture, {
    day: 13,
    month: 11,
    year: 2026,
    hour: 14,
    minute: 45,
    home: "Cracovia",
    away: "Lech Poznań",
    score: "- : -",
  });

  const tbd = parseFixture("13 | 02 | 2027 00:00", ["Lech Poznań", "- : -", "Wisła Płock"]);
  assert.equal(tbd?.hour, undefined);
  assert.equal(tbd?.away, "Wisła Płock");
});

test("Opera dates accept the venue's dotted format only", () => {
  assert.deepEqual(parseDate("12.12.2026"), { day: 12, month: 11, year: 2026 });
  assert.deepEqual(parseDate("1.2.2027"), { day: 1, month: 1, year: 2027 });
  assert.equal(parseDate("2026-12-12"), null);
  assert.equal(parseDate("32.12.2026"), null);
});

test("Filharmonia extracts the hall from double-time lines", () => {
  assert.deepEqual(venueFromTime("godz. 19, Aula Uniwersytecka"), {
    time: "19:00",
    venue: "Aula Uniwersytecka",
  });
  assert.deepEqual(
    venueFromTime("godz. 11:30, 11:30, Sala im. bp. Jana Lubrańskiego, Collegium Minus UAM"),
    {
      time: "11:30",
      venue: "Sala im. bp. Jana Lubrańskiego, Collegium Minus UAM",
    }
  );
});

test("Filharmonia rejects touring concerts outside Poznań", () => {
  assert.equal(isOutOfTown("Katowice, Sala koncertowa NOSPR"), true);
  assert.equal(isOutOfTown("Aula UAM"), false);
  assert.equal(isOutOfTown("Sala im. bp. Jana Lubrańskiego, Collegium Minus UAM"), false);
});
