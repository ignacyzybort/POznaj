import { Scraper, ScrapedEvent } from "./base";
import axios from "axios";
import { matchVenue } from "@/lib/venues";
import { districtFallback } from "./geocode";
import { guessVibesForCategory } from "@/lib/vibes";
import {
  classifyCategory,
  cleanDescription,
  cleanTitle,
  normalizeSpace,
  warsawDate,
} from "./text";
import { absoluteUrl } from "./detail";

const BASE = "https://ckzamek.pl";
const SEARCH_URL = `${BASE}/public/api/search/`;
const SOURCE = "ckzamek";
const UA = "POznaj/1.0 (+https://po-znaj.pl)";
const DAYS_AHEAD = 150;

// CK Zamek's own categories are curated and more reliable than keyword guesses.
const CATEGORY_MAP: Record<string, string> = {
  "Muzyka": "Muzyka",
  "Teatr / taniec": "Teatr",
  "Sztuki wizualne": "Sztuka",
  "Kino Pałacowe": "Kino",
  "Edukacja": "Warsztaty",
  "Literatura": "Konferencje",
  "Historia i zwiedzanie": "Sztuka",
  "Przestrzeń miasta": "Konferencje",
  "Programy Społeczne": "Inne",
};

const NOT_EVENTS = /^(kino nieczynne|przerwa świąteczna|zamek nieczynny)/i;
const NOT_EVENT_TITLE = /sprawdź program|sprawdz program/i;

interface CkPhoto {
  sizes?: { lg?: string; md?: string; sm?: string };
}

export interface CkEvent {
  id: number;
  title?: string;
  photo?: CkPhoto | null;
  description?: string;
  start_date?: string;
  start_time?: string | null;
  end_date?: string | null;
  occurrence?: string | null;
  place?: string | null;
  category?: string | null;
  url?: string;
  lead?: string;
  ticket_type?: number;
}

interface CkResponse {
  events?: CkEvent[];
  constant_events?: CkEvent[];
}

function splitDate(raw: string | null | undefined): { y: number; m: number; d: number } | null {
  if (!raw) return null;
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function splitTime(raw: string | null | undefined): { hour: number; minute: number } | null {
  if (!raw) return null;
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function toEvent(raw: CkEvent): ScrapedEvent | null {
  const title = cleanTitle(raw.title ?? "");
  if (!title || NOT_EVENTS.test(title) || NOT_EVENT_TITLE.test(title)) return null;

  const start = splitDate(raw.start_date);
  if (!start) return null;

  const startClock = splitTime(raw.start_time);
  const startDate = startClock
    ? warsawDate(start.y, start.m, start.d, startClock.hour, startClock.minute)
    : warsawDate(start.y, start.m, start.d, 12, 0);

  const end = splitDate(raw.end_date);
  const endDate = end
    ? warsawDate(end.y, end.m, end.d, 23, 59)
    : new Date(startDate.getTime() + (startClock ? 180 : 720) * 60 * 1000);

  if (endDate.getTime() < Date.now()) return null;

  const mapped = raw.category ? CATEGORY_MAP[raw.category] : undefined;
  const guessed = classifyCategory(title, raw.description ?? raw.lead, "CK Zamek");
  const generic = !mapped || mapped === "Warsztaty" || mapped === "Konferencje" || mapped === "Inne";
  const category = generic && (guessed === "Muzyka" || guessed === "Teatr" || guessed === "Kino")
    ? guessed
    : mapped ?? guessed ?? "Inne";

  const venue = matchVenue("CK Zamek");
  const fallback = districtFallback("Centrum");
  const place = normalizeSpace(raw.place ?? "");
  const body = (cleanDescription(raw.description) ?? cleanDescription(raw.lead))
    ?.replace(/\s*Podziel się opinią[\s\S]*$/i, "")
    .trim();
  // `sanitizeEvent` runs `cleanDescription` again and cuts at the first
  // "Miejsce:" marker, so the room must not be prepended as metadata — it would
  // delete the whole lead. Keep the body first and append the room.
  const description = [body, place ? `Sala: ${place}.` : ""].filter(Boolean).join(" ") ||
    "Wydarzenie w Centrum Kultury ZAMEK.";

  const image = raw.photo?.sizes?.lg ?? raw.photo?.sizes?.md;

  return {
    title,
    description,
    imageUrl: absoluteUrl(BASE, image),
    sourceUrl: raw.url ?? `${BASE}/podstrony/15-program`,
    startDate,
    endDate,
    time: startClock
      ? `${String(startClock.hour).padStart(2, "0")}:${String(startClock.minute).padStart(2, "0")}`
      : undefined,
    placeName: "CK Zamek",
    address: venue?.address,
    district: venue?.district ?? fallback.district,
    category,
    vibes: guessVibesForCategory(category),
    source: SOURCE,
    sourceId: `ckzamek/${raw.id}`,
    coordsX: venue?.lat ?? fallback.lat,
    coordsY: venue?.lon ?? fallback.lon,
    price: raw.ticket_type === 0 ? "Wstęp wolny" : undefined,
    outdoor: false,
  };
}

export class CkZamekScraper implements Scraper {
  name = SOURCE;

  async scrape(): Promise<ScrapedEvent[]> {
    console.log("[CKZamek] Fetching events API...");

    const now = Math.floor(Date.now() / 1000);
    const end = now + DAYS_AHEAD * 24 * 60 * 60;

    const { data } = await axios.get<CkResponse>(SEARCH_URL, {
      headers: { "User-Agent": UA },
      params: { q: "", startDay: now, endDay: end, widgetHash: 0 },
      timeout: 20000,
    });

    const events: ScrapedEvent[] = [];
    const seen = new Set<string>();

    for (const raw of [...(data.events ?? []), ...(data.constant_events ?? [])]) {
      const event = toEvent(raw);
      if (!event) continue;
      if (seen.has(event.sourceId)) continue;
      seen.add(event.sourceId);
      events.push(event);
    }

    console.log(
      `[CKZamek] ${events.length} events parsed ` +
      `(${(data.events ?? []).length} regular, ${(data.constant_events ?? []).length} ongoing)`
    );
    return events;
  }
}
