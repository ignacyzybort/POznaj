import { Scraper, ScrapedEvent } from "./base";
import axios from "axios";
import * as cheerio from "cheerio";
import { matchVenue } from "@/lib/venues";
import { districtFallback } from "./geocode";
import { guessVibesForCategory } from "@/lib/vibes";
import {
  classifyCategory,
  cleanDescription,
  cleanTitle,
  dateKeyInWarsaw,
  parseSourceDate,
  warsawDate,
} from "./text";

const BASE = "https://www.put.poznan.pl";
const SOURCE = "put";
const UA = "POznaj/1.0 (+https://po-znaj.pl)";
const MONTHS_AHEAD = 3;

type MonthLink = { href: string; date: string };

/**
 * PUT runs Drupal's calendar on /wydarzenia/YYYYMM. The old parser looked for
 * day numbers inside arbitrary table cells, which never matched the real
 * markup (`[data-date]` cells with `.item a[href^="/wydarzenie/"]`) and
 * produced zero events. Read the month grids, then enrich each event from its
 * detail page.
 */
function monthKeys(count: number): string[] {
  const [year, month] = dateKeyInWarsaw(new Date()).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 + i, 1));
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

function collectLinks(html: string): MonthLink[] {
  const $ = cheerio.load(html);
  const links: MonthLink[] = [];

  $("[data-date]").each((_, cell) => {
    const $cell = $(cell);
    const date = $cell.attr("data-date") ?? "";
    $cell.find(".item a[href^='/wydarzenie/']").each((__, link) => {
      const href = $(link).attr("href");
      if (href) links.push({ href, date });
    });
  });

  return links;
}

function stripMetadata(text: string): string {
  // Drupal concatenates field labels without separators:
  // "Data: ...Godzina: 9:00–13:00Miejsce: ...Organizator: ..."
  return text.replace(
    /(?:Data|Godzina|Miejsce|Organizator|Bilety|Wstęp|Kontakt)\s*:.*?(?=(?:Data|Godzina|Miejsce|Organizator|Bilety|Wstęp|Kontakt)\s*:|$)/g,
    " "
  );
}

function parseClock(text: string): { start: [number, number]; end?: [number, number] } | null {
  const m = text.match(
    /(?:godz\.?\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)\s*[–\-—]\s*([01]?\d|2[0-3])[:.]([0-5]\d)/
  );
  if (!m) {
    const single = text.match(/godz\.?\s*([01]?\d|2[0-3])[:.]([0-5]\d)/i);
    if (!single) return null;
    return { start: [Number(single[1]), Number(single[2])] };
  }
  return {
    start: [Number(m[1]), Number(m[2])],
    end: [Number(m[3]), Number(m[4])],
  };
}

async function scrapeDetail(link: MonthLink): Promise<ScrapedEvent | null> {
  const url = `${BASE}${link.href}`;
  const { data } = await axios.get(url, {
    headers: { "User-Agent": UA },
    timeout: 15000,
  });
  const $ = cheerio.load(data);

  const title = cleanTitle($("title").text().split("|")[0]);
  if (!title) return null;

  const article = $("article.event").first();
  const body = article.text().replace(/\s+/g, " ").trim();
  const meta = $('meta[name="description"]').attr("content") ?? "";
  const fullText = `${meta} ${body}`.replace(/\s+/g, " ").trim();

  // The detail field stores date-only events at 12:00Z. Trust the listing date
  // first, then the ISO attribute, and take the real hour from the prose.
  const iso = article.find("time").first().attr("datetime") ?? "";
  const parsed = parseSourceDate(iso) ?? parseSourceDate(link.date);
  if (!parsed) return null;

  const clock = parseClock(fullText);
  const dateMatch = iso.match(/^(\d{4})-(\d{2})-(\d{2})/) ?? link.date.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!dateMatch) return null;

  const y = Number(dateMatch[1]);
  const mo = Number(dateMatch[2]) - 1;
  const d = Number(dateMatch[3]);
  const startDate = clock ? warsawDate(y, mo, d, clock.start[0], clock.start[1]) : parsed.date;
  const endDate = clock?.end
    ? warsawDate(y, mo, d, clock.end[0], clock.end[1])
    : warsawDate(y, mo, d, 23, 59);

  if (endDate < new Date()) return null;

  const venue = matchVenue("Politechnika Poznańska");
  const fallback = districtFallback("Jezyce");

  const description = cleanDescription(stripMetadata(fullText));
  const category = classifyCategory(title, description, "Politechnika Poznańska") ?? "Konferencje";
  const slug = link.href.replace(/^\/wydarzenie\//, "").replace(/\/$/, "");

  return {
    title,
    description,
    sourceUrl: url,
    startDate,
    endDate,
    time: clock ? `${String(clock.start[0]).padStart(2, "0")}:${String(clock.start[1]).padStart(2, "0")}` : undefined,
    placeName: "Politechnika Poznańska",
    address: venue?.address,
    district: venue?.district || fallback.district,
    category,
    vibes: guessVibesForCategory(category),
    source: SOURCE,
    sourceId: `put/${slug}`,
    coordsX: venue?.lat || fallback.lat,
    coordsY: venue?.lon || fallback.lon,
    outdoor: false,
  };
}

export class PutScraper implements Scraper {
  name = "put";

  async scrape(): Promise<ScrapedEvent[]> {
    console.log("[PUT] Fetching calendar...");

    const seen = new Set<string>();
    const links: MonthLink[] = [];

    for (const key of monthKeys(MONTHS_AHEAD)) {
      try {
        const { data } = await axios.get(`${BASE}/wydarzenia/${key}`, {
          headers: { "User-Agent": UA },
          timeout: 15000,
        });
        for (const link of collectLinks(data)) {
          if (seen.has(link.href)) continue;
          seen.add(link.href);
          links.push(link);
        }
      } catch (error) {
        console.error(`[PUT] month ${key} failed:`, error instanceof Error ? error.message : error);
      }
    }

    console.log(`[PUT] ${links.length} event links found`);

    const events: ScrapedEvent[] = [];
    for (const link of links) {
      try {
        const event = await scrapeDetail(link);
        if (event) events.push(event);
      } catch (error) {
        console.error(`[PUT] ${link.href} failed:`, error instanceof Error ? error.message : error);
      }
      // Be polite to a university server; the calendar is small.
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    console.log(`[PUT] ${events.length} upcoming events parsed`);
    return events;
  }
}
