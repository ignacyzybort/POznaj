import { Scraper, ScrapedEvent } from "./base";
import axios from "axios";
import * as cheerio from "cheerio";
import { matchVenue } from "@/lib/venues";
import { districtFallback } from "./geocode";
import { guessVibesForCategory } from "@/lib/vibes";
import {
  cleanDescription,
  cleanTitle,
  dateKeyInWarsaw,
  normalizeSpace,
  warsawDate,
} from "./text";

const BASE = "https://filharmoniapoznanska.pl";
const SOURCE = "filharmonia";
const UA = "POznaj/1.0 (+https://po-znaj.pl)";
const MONTHS_AHEAD = 4;

// Touring concerts outside Poznań are not part of the city feed.
export const OUT_OF_TOWN = /\b(katowice|warszawa|kraków|wrocław|gdańsk|gdynia|sopot|łódź|szczecin|bydgoszcz|toruń|lublin|rzeszów|białystok|pozostałe miasta)\b/i;

// The site uses ASCII month slugs (no diacritics) in /koncerty-miesiac/<slug>-<year>/.
const MONTH_SLUGS = [
  "styczen", "luty", "marzec", "kwiecien", "maj", "czerwiec",
  "lipiec", "sierpien", "wrzesien", "pazdziernik", "listopad", "grudzien",
];

function monthPages(count: number): string[] {
  const [year, month] = dateKeyInWarsaw(new Date()).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 + i, 1));
    return `${BASE}/koncerty-miesiac/${MONTH_SLUGS[d.getUTCMonth()]}-${d.getUTCFullYear()}/`;
  });
}

export function venueFromTime(text: string): { time?: string; venue?: string } {
  const timeMatch =
    text.match(/godz\.?\s*([01]?\d|2[0-3])(?:[:.]([0-5]\d))?/i) ??
    text.match(/([01]?\d|2[0-3])[:.]([0-5]\d)/);
  const time = timeMatch
    ? `${String(Number(timeMatch[1])).padStart(2, "0")}:${timeMatch[2] ?? "00"}`
    : undefined;

  // The line can start with one or two clock values: "godz. 19, Aula" or
  // "godz. 11:30, 11:30, Sala ...". Strip them before treating the rest as the hall.
  let venue = normalizeSpace(text);
  for (let i = 0; i < 4; i++) {
    const next = venue
      .replace(/^godz\.?\s*/i, "")
      .replace(/^([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:[–-]\s*([01]?\d|2[0-3])[:.]([0-5]\d))?\s*,?\s*/, "")
      .replace(/^([01]?\d|2[0-3])\s*,\s*/, "")
      .replace(/^[,;–—-]+\s*/, "");
    if (next === venue) break;
    venue = next;
  }
  venue = normalizeSpace(venue);
  return { time, venue: venue || undefined };
}

export function isOutOfTown(value: string): boolean {
  return OUT_OF_TOWN.test(value);
}

export class FilharmoniaScraper implements Scraper {
  name = "filharmonia";

  async scrape(): Promise<ScrapedEvent[]> {
    console.log("[Filharmonia] Fetching monthly programmes...");

    const events: ScrapedEvent[] = [];
    const seen = new Set<string>();

    for (const url of monthPages(MONTHS_AHEAD)) {
      try {
        const { data } = await axios.get(url, { headers: { "User-Agent": UA }, timeout: 20000 });
        const $ = cheerio.load(data);

        $(".concert__item").each((_, el) => {
          const $item = $(el);
          const id = ($item.attr("id") ?? "").trim();
          const match = id.match(/^(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})$/);
          if (!match) return;
          if (seen.has(id)) return;

          const title = cleanTitle(
            $item.find(".concert__title").first().text() ||
            $item.find("h3").first().text()
          );
          if (!title) return;

          const y = Number(match[1]);
          const mo = Number(match[2]) - 1;
          const d = Number(match[3]);
          const hour = Number(match[4]);
          const minute = Number(match[5]);
          const startDate = warsawDate(y, mo, d, hour, minute);
          if (startDate.getTime() + 60 * 60 * 1000 < Date.now()) return;

          const timeText = normalizeSpace($item.find(".concert__time").first().text());
          const parsed = venueFromTime(timeText);
          const venueRaw = parsed.venue ?? "Filharmonia Poznańska";
          if (isOutOfTown(venueRaw)) return;
          const venueName = /aula uniwersytecka/i.test(venueRaw)
            ? "Aula UAM"
            : /collegium minus|jana lubrańskiego/i.test(venueRaw)
              ? "Collegium Minus UAM"
              : /filharmonia/i.test(venueRaw)
                ? "Filharmonia Poznańska"
                : venueRaw;
          const venue = matchVenue(venueName) ?? matchVenue("Filharmonia Poznańska");
          const fallback = districtFallback("Centrum");

          const imageUrl =
            $item.find(".concert__photo .concert__link-photo").first().attr("href")?.trim() ||
            $item.find(".concert__photo img").first().attr("src")?.trim() ||
            undefined;

          const program = normalizeSpace($item.find(".concert__program").first().text())
            .replace(/^Program:\s*/i, "")
            .replace(/Koncert współfinansowany przez:.*$/i, "")
            .trim();
          const description = cleanDescription(program) ||
            (venueRaw !== "Filharmonia Poznańska" ? `Koncert w ${venueRaw}.` : "Koncert w Filharmonii Poznańskiej.");

          const endDate = new Date(startDate.getTime() + 150 * 60 * 1000);

          seen.add(id);
          events.push({
            title,
            description,
            imageUrl,
            sourceUrl: `${url}#${id}`,
            startDate,
            endDate,
            time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
            placeName: venueName,
            address: venue?.address,
            district: venue?.district ?? fallback.district,
            category: "Muzyka",
            vibes: guessVibesForCategory("Muzyka"),
            source: SOURCE,
            sourceId: `filharmonia/${id}`,
            coordsX: venue?.lat ?? fallback.lat,
            coordsY: venue?.lon ?? fallback.lon,
            outdoor: false,
          });
        });

        console.log(`[Filharmonia] ${url.split("/").slice(-2)[0]}: ${events.length} events so far`);
      } catch (error) {
        console.error(
          `[Filharmonia] ${url} failed:`,
          error instanceof Error ? error.message : error
        );
      }
    }

    console.log(`[Filharmonia] ${events.length} upcoming concerts parsed`);
    return events;
  }
}
