import test from "node:test";
import assert from "node:assert/strict";
import {
  LANDING_CATEGORIES,
  LANDING_NAV,
  breadcrumbJsonLd,
  findLandingCategory,
  itemListJsonLd,
  landingCategoryPath,
  todayLabel,
  weekendLabel,
  eventCountLabel,
} from "./landing";
import type { LandingEvent } from "./data";

function at(iso: string): Date {
  return new Date(`${iso}T12:00:00+01:00`);
}

test("findLandingCategory knows every configured slug and nothing else", () => {
  for (const category of LANDING_CATEGORIES) {
    assert.equal(findLandingCategory(category.slug)?.h1, category.h1);
    assert.equal(landingCategoryPath(category.slug), `/wydarzenia/${category.slug}`);
  }
  assert.equal(findLandingCategory("nie-ma-takiej"), undefined);
});

test("LANDING_NAV links every category plus the theme pages", () => {
  const hrefs = LANDING_NAV.map((link) => link.href);
  assert.equal(hrefs[0], "/wydarzenia");
  for (const category of LANDING_CATEGORIES) {
    assert.ok(hrefs.includes(`/wydarzenia/${category.slug}`));
  }
  assert.ok(hrefs.includes("/weekend"));
  assert.ok(hrefs.includes("/darmowe"));
  assert.ok(hrefs.includes("/dzisiaj"));
  assert.ok(hrefs.includes("/dla-dzieci"));
  assert.ok(hrefs.includes("/miejsca"));
});

test("eventCountLabel follows Polish plural rules", () => {
  assert.equal(eventCountLabel(1), "1 wydarzenie");
  assert.equal(eventCountLabel(2), "2 wydarzenia");
  assert.equal(eventCountLabel(4), "4 wydarzenia");
  assert.equal(eventCountLabel(5), "5 wydarzeń");
  assert.equal(eventCountLabel(12), "12 wydarzeń");
  assert.equal(eventCountLabel(14), "14 wydarzeń");
  assert.equal(eventCountLabel(22), "22 wydarzenia");
  assert.equal(eventCountLabel(112), "112 wydarzeń");
  assert.equal(eventCountLabel(122), "122 wydarzenia");
  assert.equal(eventCountLabel(446), "446 wydarzeń");
});

test("weekendLabel keeps the current weekend on Wednesday, Friday and Sunday", () => {
  assert.equal(weekendLabel(at("2026-12-09")), "11–13 grudnia 2026");
  assert.equal(weekendLabel(at("2026-12-11")), "11–13 grudnia 2026");
  assert.equal(weekendLabel(at("2026-12-13")), "11–13 grudnia 2026");
});

test("weekendLabel spells out both months when the weekend crosses one", () => {
  assert.equal(weekendLabel(at("2025-05-31")), "30 maja – 1 czerwca 2025");
});

test("weekendLabel spells out both years around New Year", () => {
  assert.equal(weekendLabel(at("2027-12-31")), "31 grudnia 2027 – 2 stycznia 2028");
});

test("todayLabel names the warsaw day in Polish", () => {
  assert.equal(todayLabel(at("2026-12-13")), "niedziela, 13 grudnia 2026");
  assert.equal(todayLabel(new Date("2026-12-13T23:30:00+01:00")), "niedziela, 13 grudnia 2026");
});

test("breadcrumbJsonLd points the root at the bare site URL", () => {
  const jsonLd = breadcrumbJsonLd(
    [
      { name: "Strona główna", href: "/" },
      { name: "Koncerty", href: "/wydarzenia/koncerty" },
    ],
    "https://po-znaj.pl",
  );

  assert.equal(jsonLd["@type"], "BreadcrumbList");
  assert.deepEqual(
    jsonLd.itemListElement.map((item) => [item.position, item.name, item.item]),
    [
      [1, "Strona główna", "https://po-znaj.pl"],
      [2, "Koncerty", "https://po-znaj.pl/wydarzenia/koncerty"],
    ],
  );
});

test("itemListJsonLd emits a schema.org Event per card", () => {
  const events: LandingEvent[] = [
    {
      id: "ev1",
      title: "Koncert",
      startDate: "2026-12-12T19:00:00.000Z",
      endDate: "2026-12-12T21:00:00.000Z",
      imageUrl: "https://example.com/poster.jpg",
      placeName: "Klub",
      district: "Centrum",
      category: "Muzyka",
      score: 80,
    },
  ];

  const jsonLd = itemListJsonLd("Koncerty w Poznaniu", events, "https://po-znaj.pl");
  assert.equal(jsonLd["@type"], "ItemList");
  assert.equal(jsonLd.numberOfItems, 1);
  assert.equal(jsonLd.itemListElement[0].position, 1);
  assert.equal(jsonLd.itemListElement[0].item["@type"], "Event");
  assert.equal(jsonLd.itemListElement[0].item.url, "https://po-znaj.pl/event/ev1");
  assert.equal(jsonLd.itemListElement[0].item.image, "https://example.com/poster.jpg");
  assert.equal(jsonLd.itemListElement[0].item.location.address.addressLocality, "Poznań");
});
