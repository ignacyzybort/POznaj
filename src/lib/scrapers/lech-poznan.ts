import { Scraper, ScrapedEvent } from "./base";
import axios from "axios";
import * as cheerio from "cheerio";
import { matchVenue } from "@/lib/venues";
import { districtFallback } from "./geocode";
import { guessVibesForCategory } from "@/lib/vibes";
import { normalizeSpace, warsawDate } from "./text";

const BASE = "https://www.lechpoznan.pl";
const LIST_URL = `${BASE}/terminarz--wyniki,47.html`;
const SOURCE = "lech-poznan";
const UA = "POznaj/1.0 (+https://po-znaj.pl)";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/ł/g, "l")
    .replace(/[ąćęńóśźż]/g, (c) => ({ ą: "a", ć: "c", ę: "e", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" })[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export interface Fixture {
  day: number;
  month: number;
  year: number;
  hour?: number;
  minute?: number;
  home: string;
  away: string;
  score: string;
}

export function parseFixture(dateText: string, teamNames: string[]): Fixture | null {
  const dateMatch = dateText.match(
    /^(\d{2})\s*\|\s*(\d{2})\s*\|\s*(\d{4})(?:\s+(\d{2}):(\d{2}))?/
  );
  if (!dateMatch) return null;

  const day = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const year = Number(dateMatch[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;

  if (teamNames.length < 3) return null;
  const [home, score, away] = teamNames;
  if (!home || !away || /^lech poznań$/.test(away)) return null;

  // 00:00 means the kick-off time has not been announced yet.
  const hour = dateMatch[4] && dateMatch[4] !== "00" ? Number(dateMatch[4]) : undefined;
  const minute = dateMatch[5] ? Number(dateMatch[5]) : undefined;

  return { day, month, year, hour, minute, home, away, score };
}

export class LechPoznanScraper implements Scraper {
  name = SOURCE;

  async scrape(): Promise<ScrapedEvent[]> {
    console.log("[Lech] Fetching fixture list...");

    const { data } = await axios.get(LIST_URL, {
      headers: { "User-Agent": UA },
      timeout: 20000,
    });
    const $ = cheerio.load(data);

    const venue = matchVenue("Enea Stadion");
    const fallback = districtFallback("Jezyce");
    const events: ScrapedEvent[] = [];
    const seen = new Set<string>();

    $(".monthMatches .Item").each((_, el) => {
      const $item = $(el);
      const dateText = normalizeSpace($item.find(".Data p").first().text());
      const teamNames = $item
        .find(".Data")
        .children("div")
        .eq(1)
        .find("span")
        .toArray()
        .map((span) => normalizeSpace($(span).text()));
      const fixture = parseFixture(dateText, teamNames);
      if (!fixture) return;

      // Only home games happen in Poznań; away fixtures belong to other cities.
      if (!/^lech poznań$/i.test(fixture.home)) return;

      const startDate = warsawDate(
        fixture.year,
        fixture.month,
        fixture.day,
        fixture.hour ?? 12,
        fixture.minute ?? 0
      );
      if (startDate.getTime() + 60 * 60 * 1000 < Date.now()) return;

      const title = `Lech Poznań – ${fixture.away}`;
      const key = `${startDate.toISOString().slice(0, 10)}|${slugify(fixture.away)}`;
      if (seen.has(key)) return;
      seen.add(key);

      events.push({
        title,
        description: `Mecz piłkarski na Enea Stadionie: Lech Poznań – ${fixture.away}.`,
        sourceUrl: LIST_URL,
        startDate,
        endDate: new Date(startDate.getTime() + 120 * 60 * 1000),
        time: fixture.hour != null
          ? `${String(fixture.hour).padStart(2, "0")}:${String(fixture.minute ?? 0).padStart(2, "0")}`
          : undefined,
        placeName: "Enea Stadion",
        address: venue?.address,
        district: venue?.district ?? fallback.district,
        category: "Sport",
        vibes: guessVibesForCategory("Sport"),
        source: SOURCE,
        sourceId: `lech-poznan/${startDate.toISOString().slice(0, 10)}-${slugify(fixture.away)}`,
        coordsX: venue?.lat ?? fallback.lat,
        coordsY: venue?.lon ?? fallback.lon,
        outdoor: true,
      });
    });

    console.log(`[Lech] ${events.length} upcoming home matches parsed`);
    return events;
  }
}
