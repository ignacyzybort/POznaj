// Feed shaping: the catalogue is ~82% cinema, so a plain score/date sort turns
// the home page into a film listing. These pure helpers keep the first screen a
// city guide: they de-clump categories, hide withdrawn events, strip legacy SEO
// tails and select the themed rails ("Na weekend", "Ten tydzień", ...).
//
// Everything here is deterministic and timezone-stable (Europe/Warsaw) so the
// server render and the client hydration produce the same order.

import { warsawDayKey, warsawToUtc } from "./warsaw-time";

export { warsawDayKey } from "./warsaw-time";

const PL_TZ = "Europe/Warsaw";
const DAY_MS = 86_400_000;

export interface FeedEventLike {
  id: string;
  title: string;
  category: string;
  score: number;
  startDate: string;
  endDate: string;
  price?: string | null;
  description?: string | null;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function keyParts(key: string): { year: number; month: number; day: number } {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month, day };
}

/** Midnight in Warsaw for a `YYYY-MM-DD` key — used to narrow SQL ranges. */
export function dayStartUtc(key: string): Date {
  const { year, month, day } = keyParts(key);
  return warsawToUtc(year, month, day, 0, 0);
}

export function addDaysToKey(key: string, days: number): string {
  const { year, month, day } = keyParts(key);
  // Anchor at noon so a DST switch cannot move the calendar day backwards.
  return warsawDayKey(warsawToUtc(year, month, day + days, 12, 0));
}

function warsawWeekday(date: Date): number {
  const short = new Intl.DateTimeFormat("en-US", { timeZone: PL_TZ, weekday: "short" }).format(date);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(short);
}

// ---------------------------------------------------------------------------
// Titles
// ---------------------------------------------------------------------------

const WITHDRAWN_TITLE =
  /^\s*(?:wydarzenie\s+)?(?:odwołan[ey]|brak\s+miejsc|wyprzedan[ey])\b/i;

/** Sources sometimes announce a cancellation in the description only. */
const CANCELLED_DESCRIPTION =
  /\b(?:wydarzenie|koncert|spektakl|warsztaty|spotkanie|pokaz|seans)\s+(?:został[oy]?|zostały|jest|są)\s+odwołan[ey]\b/i;

/** Withdrawn or sold-out listings are useless in a recommendation rail. */
export function isWithdrawnTitle(title: string): boolean {
  return WITHDRAWN_TITLE.test(title);
}

/** True when the title or the description says the event is off. */
export function isCancelledEvent(
  event: Pick<FeedEventLike, "title" | "description">
): boolean {
  if (isWithdrawnTitle(event.title)) return true;
  return Boolean(event.description && CANCELLED_DESCRIPTION.test(event.description));
}

// Same tail the scraper strips ("Małach | koncert w Poznaniu"), applied at read
// time so rows saved by older parsers render clean without a data migration.
const SEO_TITLE_TAIL =
  /\s*\|\s*(?:koncert|koncerty|spektakl|spektakle|warsztaty|wystawa|wystawy|festiwal|wydarzenie|wydarzenia|recital|stand-?up|impreza|kino)\s+w\s+(?:poznaniu|poznan)\s*$/i;

export function displayTitle(title: string): string {
  const cleaned = title
    .replace(SEO_TITLE_TAIL, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s|–—-]+|[\s|–—-]+$/g, "")
    .trim();
  return cleaned.length > 0 ? cleaned : title;
}

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

const FREE_PRICE =
  /^(?:0(?:[.,]00)?\s*z[łl]|free|wstęp\s+wolny|wstęp\s+bezpłatn\w*|bezpłatn\w*)(?:\s|$)/i;

/**
 * Coarse substrings for a SQL prefilter. The exact rule is `isFreeEvent`; this
 * list only narrows the rows so the regex does not run over the whole table.
 */
export const FREE_PRICE_PATTERNS = ["0 zł", "0,00", "wolny", "bezpłatn", "free"] as const;

/** True only when the price field itself says the entry is free. */
export function isFreeEvent(event: Pick<FeedEventLike, "price">): boolean {
  if (!event.price) return false;
  return FREE_PRICE.test(event.price.trim());
}

function overlapsRange(event: FeedEventLike, fromKey: string, toKey: string): boolean {
  return warsawDayKey(event.startDate) <= toKey && warsawDayKey(event.endDate) >= fromKey;
}

/** Friday–Sunday window around `now` (the current weekend on Fri/Sat/Sun). */
export function weekendRange(now: Date): { from: string; to: string } {
  const weekday = warsawWeekday(now);
  const offsetToFriday = weekday === 5 ? 0 : weekday === 6 ? -1 : weekday === 0 ? -2 : 5 - weekday;
  const from = warsawDayKey(addDays(now, offsetToFriday));
  const to = warsawDayKey(addDays(now, offsetToFriday + 2));
  return { from, to };
}

// ---------------------------------------------------------------------------
// Diversity
// ---------------------------------------------------------------------------

/**
 * Re-order an already-ranked list so no category dominates the top of the feed.
 *
 * - `maxRun` — at most N cards of the same category in a row.
 * - `maxShare` / `window` — within the first `window` cards, a category can
 *   take at most `ceil(window * maxShare)` slots.
 *
 * Categories are consumed round-robin from the front of their own queue, so
 * each category keeps its internal relevance order. When constraints cannot be
 * satisfied the remainder is appended unchanged — with a 4:1 cinema catalogue
 * the tail of the feed is cinema, and that is honest.
 */
export function diversifyFeed<T extends { category: string }>(
  events: T[],
  { maxRun = 2, maxShare = 0.45, window = 60 }: { maxRun?: number; maxShare?: number; window?: number } = {},
): T[] {
  if (events.length < 3) return [...events];

  const buckets = new Map<string, T[]>();
  for (const event of events) {
    const queue = buckets.get(event.category);
    if (queue) queue.push(event);
    else buckets.set(event.category, [event]);
  }
  if (buckets.size < 2) return [...events];

  const categories = [...buckets.keys()];
  const quota = Math.max(2, Math.ceil(window * maxShare));
  const used = new Map<string, number>();
  const lastUse = new Map<string, number>();
  const out: T[] = [];

  const runLength = (category: string): number => {
    let run = 0;
    for (let i = out.length - 1; i >= 0 && out[i].category === category; i--) run++;
    return run;
  };

  while (out.length < events.length) {
    const position = out.length;
    const inWindow = position < window;
    // Always take the category that has waited longest since its last card.
    // That is a true round-robin (Sztuka, Muzyka, Teatr, …, Kino), not "two of
    // everything in insertion order", which would still leave cinema out of
    // the first page entirely.
    const choose = (respectRun: boolean, respectQuota: boolean): string | null => {
      let best: string | null = null;
      let bestLast = Number.POSITIVE_INFINITY;
      for (const category of categories) {
        if (buckets.get(category)!.length === 0) continue;
        if (respectQuota && inWindow && (used.get(category) ?? 0) >= quota) continue;
        if (respectRun && runLength(category) >= maxRun) continue;
        const last = lastUse.get(category) ?? -1;
        if (last < bestLast) {
          bestLast = last;
          best = category;
        }
      }
      return best;
    };

    // 1) both rules hold, 2) relax the run rule, 3) relax the quota rule.
    const pick =
      choose(true, true) ??
      choose(false, true) ??
      choose(true, false) ??
      categories.find((category) => buckets.get(category)!.length > 0) ??
      null;

    if (!pick) break;

    out.push(buckets.get(pick)!.shift()!);
    used.set(pick, (used.get(pick) ?? 0) + 1);
    lastUse.set(pick, out.length - 1);
  }

  return out;
}

// ---------------------------------------------------------------------------
// Rails
// ---------------------------------------------------------------------------

function byScoreThenDate(a: FeedEventLike, b: FeedEventLike): number {
  if (b.score !== a.score) return b.score - a.score;
  return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
}

function clean(events: FeedEventLike[]): FeedEventLike[] {
  return events.filter((event) => !isWithdrawnTitle(event.title));
}

export function pickWeekend<T extends FeedEventLike>(events: T[], now: Date, limit = 8): T[] {
  const { from, to } = weekendRange(now);
  const pool = clean(events).filter((event) => overlapsRange(event, from, to));
  return diversifyFeed([...pool].sort(byScoreThenDate), { window: limit }).slice(0, limit) as T[];
}

export function pickThisWeek<T extends FeedEventLike>(events: T[], now: Date, limit = 8): T[] {
  const todayKey = warsawDayKey(now);
  const endKey = addDaysToKey(todayKey, 7);
  const pool = clean(events).filter((event) => {
    const startKey = warsawDayKey(event.startDate);
    return startKey >= todayKey && startKey <= endKey;
  });
  return diversifyFeed([...pool].sort(byScoreThenDate), { window: limit }).slice(0, limit) as T[];
}

export function pickFree<T extends FeedEventLike>(events: T[], now: Date, limit = 8): T[] {
  const todayKey = warsawDayKey(now);
  const pool = clean(events).filter(
    (event) => isFreeEvent(event) && warsawDayKey(event.endDate) >= todayKey,
  );
  return diversifyFeed([...pool].sort(byScoreThenDate), { window: limit }).slice(0, limit) as T[];
}

export function pickCulture<T extends FeedEventLike>(events: T[], now: Date, limit = 8): T[] {
  const todayKey = warsawDayKey(now);
  const pool = clean(events).filter(
    (event) => event.category !== "Kino" && warsawDayKey(event.endDate) >= todayKey,
  );
  return diversifyFeed([...pool].sort(byScoreThenDate), { window: limit }).slice(0, limit) as T[];
}

/**
 * Hero candidates: what is actually on today, then the ranked catalogue as a
 * fallback. Diversified so the masthead never opens on five cinema screenings.
 */
export function pickFeatured<T extends FeedEventLike>(events: T[], now: Date, limit = 5): T[] {
  const todayKey = warsawDayKey(now);
  const visible = clean(events);
  const today = visible.filter(
    (event) => warsawDayKey(event.startDate) <= todayKey && warsawDayKey(event.endDate) >= todayKey,
  );
  const pool = today.length >= 3 ? today : visible;
  return diversifyFeed([...pool].sort(byScoreThenDate), { window: limit }).slice(0, limit) as T[];
}
