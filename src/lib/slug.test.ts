import test from "node:test";
import assert from "node:assert/strict";
import { getVenueLabel, getVenueSearch, getVenueSlug } from "./slug";

test("exact venue overrides survive the slug round-trip", () => {
  const name = "Cinema City Poznań - Kinepolis";
  const slug = getVenueSlug(name);

  assert.equal(slug, "cinema-city-poznań-kinepolis");
  assert.equal(getVenueSearch(slug), name.toLowerCase());
});

test("non-breaking spaces in stored place names are preserved", () => {
  const name = "Muzeum Sztuk Użytkowych w\u00a0Zamku";
  const slug = getVenueSlug(name);

  assert.equal(slug, "muzeum-sztuk-użytkowych-w-zamku");
  assert.equal(getVenueSearch(slug), name.toLowerCase());
  assert.equal(getVenueLabel(slug)?.replace(/\u00a0/g, " "), "Muzeum Sztuk Użytkowych W Zamku");
});

test("unknown venues fall back to a readable slug and search phrase", () => {
  assert.equal(getVenueSlug("Nowe Miejsce"), "nowe-miejsce");
  assert.equal(getVenueSearch("nowe-miejsce"), "nowe miejsce");
  assert.equal(getVenueLabel("nowe-miejsce"), null);
});

test("diacritics in slugs are decoded before lookup", () => {
  const encoded = encodeURIComponent("cinema-city-poznań-kinepolis");
  assert.equal(getVenueSearch(encoded), "cinema city poznań - kinepolis");
});
