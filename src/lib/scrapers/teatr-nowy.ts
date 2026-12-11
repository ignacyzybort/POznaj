import { Scraper, ScrapedEvent } from "./base";
import axios from "axios";
import * as cheerio from "cheerio";
import { matchVenue } from "@/lib/venues";
import { districtFallback } from "./geocode";
import { guessVibesForCategory } from "@/lib/vibes";
import { cleanDescription, cleanTitle, dateKeyInWarsaw, normalizeSpace, warsawDate } from "./text";
import { absoluteUrl, mapLimit } from "./detail";

const BASE = "https://teatrnowy.pl";
const SOURCE = "teatr-nowy";
const UA = "POznaj/1.0 (+https://po-znaj.pl)";
const MONTHS_AHEAD = 4;

interface Slot {
  title: string;
  href: string;
  day: number;
  month: number;
  year: number;
  time: string;
  scene: string;
}

interface Detail {
  imageUrl?: string;
  description?: string;
}

function monthPages(count: number): { url: string; year: number; month: number }[] {
  const [year, month] = dateKeyInWarsaw(new Date()).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 + i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    return {
      url: `${BASE}/repertuar/?date=${String(m).padStart(2, "0")}.${y}`,
      year: y,
      month: m,
    };
  });
}

function parseClock(raw: string): { hour: number; minute: number; label: string } | null {
  const match = raw.match(/([01]?\d|2[0-3])[:.]([0-5]\d)/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return { hour, minute, label: `${String(hour).padStart(2, "0")}:${match[2]}` };
}

function pickDescription($: cheerio.CheerioAPI): string | undefined {
  const paragraphs: string[] = [];
  $(".page-content p, article p").each((_, el) => {
    const text = normalizeSpace($(el).text());
    if (!text || text.length < 25) return;
    if (/^(Premiera|Spektakl trwa|Ograniczenia wiekowe|Ceny biletów)/i.test(text)) return;
    paragraphs.push(text);
  });
  return cleanDescription(paragraphs.slice(0, 3).join(" "));
}

async function fetchDetail(url: string): Promise<Detail> {
  try {
    const { data } = await axios.get(url, {
      headers: { "User-Agent": UA },
      timeout: 15000,
    });
    const $ = cheerio.load(data);
    const image = $('meta[property="og:image"]').attr("content");
    return {
      imageUrl: absoluteUrl(BASE, image),
      description: pickDescription($),
    };
  } catch {
    return {};
  }
}

export class TeatrNowyScraper implements Scraper {
  name = SOURCE;

  async scrape(): Promise<ScrapedEvent[]> {
    console.log("[TeatrNowy] Fetching repertoire...");

    const slots: Slot[] = [];
    const seen = new Set<string>();

    for (const page of monthPages(MONTHS_AHEAD)) {
      try {
        const { data } = await axios.get(page.url, {
          headers: { "User-Agent": UA },
          timeout: 20000,
        });
        const $ = cheerio.load(data);

        $(".repertory-box").each((_, el) => {
          const $box = $(el);
          const day = Number(normalizeSpace($box.find(".date .no").first().text()));
          if (!Number.isFinite(day) || day < 1 || day > 31) return;

          $box.find(".info").each((__, info) => {
            const $info = $(info);
            const link = $info.find(".title a").first();
            const href = link.attr("href");
            if (!href) return;

            const title = cleanTitle(link.text());
            if (!title) return;

            const clock = parseClock($info.find(".time").first().text());
            if (!clock) return;

            const scene = normalizeSpace($info.find(".place").first().text());
            const key = `${page.year}-${page.month}-${day}|${clock.label}|${href}`;
            if (seen.has(key)) return;
            seen.add(key);

            slots.push({
              title,
              href,
              day,
              month: page.month - 1,
              year: page.year,
              time: clock.label,
              scene,
            });
          });
        });

        console.log(`[TeatrNowy] ${page.month}/${page.year}: ${slots.length} slots so far`);
      } catch (error) {
        console.error(
          `[TeatrNowy] ${page.url} failed:`,
          error instanceof Error ? error.message : error
        );
      }
    }

    const detailCache = new Map<string, Detail>();
    const hrefs = [...new Set(slots.map((s) => s.href))];
    await mapLimit(hrefs, 4, async (href) => {
      detailCache.set(href, await fetchDetail(href));
      return null;
    });

    const venue = matchVenue("Teatr Nowy");
    const fallback = districtFallback("Centrum");
    const events: ScrapedEvent[] = [];

    for (const slot of slots) {
      const [hour, minute] = slot.time.split(":").map(Number);
      const startDate = warsawDate(slot.year, slot.month, slot.day, hour, minute);
      if (startDate.getTime() + 60 * 60 * 1000 < Date.now()) continue;

      const detail = detailCache.get(slot.href);
      const scene = slot.scene ? `Scena: ${slot.scene}.` : "";
      const description = [scene, detail?.description].filter(Boolean).join(" ") ||
        "Spektakl w Teatrze Nowym.";

      events.push({
        title: slot.title,
        description,
        imageUrl: detail?.imageUrl,
        sourceUrl: slot.href,
        startDate,
        endDate: new Date(startDate.getTime() + 135 * 60 * 1000),
        time: slot.time,
        placeName: "Teatr Nowy",
        address: venue?.address,
        district: venue?.district ?? fallback.district,
        category: "Teatr",
        vibes: guessVibesForCategory("Teatr"),
        source: SOURCE,
        sourceId: `teatr-nowy/${new URL(slot.href).pathname.replace(/^\/|\/$/g, "")}`,
        coordsX: venue?.lat ?? fallback.lat,
        coordsY: venue?.lon ?? fallback.lon,
        outdoor: false,
      });
    }

    console.log(`[TeatrNowy] ${events.length} upcoming performances parsed`);
    return events;
  }
}
