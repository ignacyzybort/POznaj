import { Scraper, ScrapedEvent } from "./base";
import axios from "axios";
import * as cheerio from "cheerio";
import { matchVenue } from "@/lib/venues";
import { districtFallback } from "./geocode";
import { guessVibesForCategory } from "@/lib/vibes";
import { cleanDescription, cleanTitle, normalizeSpace, warsawDate } from "./text";
import { absoluteUrl, mapLimit } from "./detail";

const BASE = "https://opera.poznan.pl";
const LIST_URL = `${BASE}/repertuar/`;
const SOURCE = "opera-poznan";
const UA = "POznaj/1.0 (+https://po-znaj.pl)";

interface Slot {
  title: string;
  href: string;
  type: string;
  scene: string;
  day: number;
  month: number;
  year: number;
  hour: number;
  minute: number;
  time: string;
}

interface Detail {
  imageUrl?: string;
  description?: string;
}

export function parseDate(raw: string): { day: number; month: number; year: number } | null {
  const match = raw.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month: month - 1, year };
}

async function fetchDetail(url: string): Promise<Detail> {
  try {
    const { data } = await axios.get(url, {
      headers: { "User-Agent": UA },
      timeout: 15000,
    });
    const $ = cheerio.load(data);
    const image = $('meta[property="og:image"]').attr("content");
    const description = normalizeSpace(
      $(".information-item__text, .description").first().text()
    );
    return {
      imageUrl: absoluteUrl(BASE, image),
      description: cleanDescription(description),
    };
  } catch {
    return {};
  }
}

export class OperaPoznanScraper implements Scraper {
  name = SOURCE;

  async scrape(): Promise<ScrapedEvent[]> {
    console.log("[Opera] Fetching repertoire...");

    const { data } = await axios.get(LIST_URL, {
      headers: { "User-Agent": UA },
      timeout: 20000,
    });
    const $ = cheerio.load(data);

    const slots: Slot[] = [];
    const seen = new Set<string>();

    $(".reportaile-item").each((_, el) => {
      const $item = $(el);
      const date = parseDate($item.find(".reportaile-item__date__title").first().text());
      if (!date) return;

      const info = normalizeSpace($item.find(".reportaile-item__date__info").first().text());
      const clock = info.match(/([01]?\d|2[0-3])[:.]([0-5]\d)/);
      if (!clock) return;

      const link = $item.find(".reportaile-item__name").first();
      const href = link.attr("href");
      if (!href) return;

      const title = cleanTitle($item.find(".reportaile-item__name__title").first().text());
      if (!title) return;

      const hour = Number(clock[1]);
      const minute = Number(clock[2]);
      const startDate = warsawDate(date.year, date.month, date.day, hour, minute);
      if (startDate.getTime() + 60 * 60 * 1000 < Date.now()) return;

      const key = `${startDate.toISOString()}|${href}`;
      if (seen.has(key)) return;
      seen.add(key);

      const type = normalizeSpace($item.find(".reportaile-item__name__info").first().text());
      const scene = normalizeSpace(
        $item.find(".place-name").first().text() ||
        $item.find(".reportaile-item__place__item").first().attr("data-tippy-content") ||
        ""
      );

      slots.push({
        title,
        href: absoluteUrl(BASE, href) as string,
        type,
        scene,
        day: date.day,
        month: date.month,
        year: date.year,
        hour,
        minute,
        time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      });
    });

    console.log(`[Opera] ${slots.length} performance slots found`);

    const detailCache = new Map<string, Detail>();
    const hrefs = [...new Set(slots.map((s) => s.href))];
    await mapLimit(hrefs, 4, async (href) => {
      detailCache.set(href, await fetchDetail(href));
      return null;
    });

    const venue = matchVenue("Teatr Wielki");
    const fallback = districtFallback("Centrum");
    const events: ScrapedEvent[] = [];

    for (const slot of slots) {
      const detail = detailCache.get(slot.href);
      const kind = /koncert/i.test(slot.type) ? "Muzyka" : "Teatr";
      const scene = slot.scene ? `${slot.scene}.` : "";
      const description = [scene, detail?.description].filter(Boolean).join(" ") ||
        "Spektakl w Teatrze Wielkim w Poznaniu.";

      events.push({
        title: slot.title,
        description,
        imageUrl: detail?.imageUrl,
        sourceUrl: slot.href,
        startDate: warsawDate(slot.year, slot.month, slot.day, slot.hour, slot.minute),
        endDate: new Date(
          warsawDate(slot.year, slot.month, slot.day, slot.hour, slot.minute).getTime() +
            180 * 60 * 1000
        ),
        time: slot.time,
        placeName: "Teatr Wielki",
        address: venue?.address,
        district: venue?.district ?? fallback.district,
        category: kind,
        vibes: guessVibesForCategory(kind),
        source: SOURCE,
        sourceId: `opera-poznan/${new URL(slot.href).pathname.replace(/^\/|\/$/g, "")}`,
        coordsX: venue?.lat ?? fallback.lat,
        coordsY: venue?.lon ?? fallback.lon,
        outdoor: false,
      });
    }

    console.log(`[Opera] ${events.length} upcoming performances parsed`);
    return events;
  }
}
