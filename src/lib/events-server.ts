import { unstable_cache } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { EventData, HomeRails, LandingEvent, PlanEvent, RailEvent } from "@/lib/data";
import { lastShowtimePassed } from "@/lib/warsaw-time";
import {
  FREE_PRICE_PATTERNS,
  addDaysToKey,
  dayStartUtc,
  displayTitle,
  diversifyFeed,
  isCancelledEvent,
  isFreeEvent,
  isWithdrawnTitle,
  pickCulture,
  pickFree,
  pickThisWeek,
  pickWeekend,
  warsawDayKey,
  weekendRange,
} from "@/lib/feed";

export type EventQueryOpts = {
  limit?: number;
  sort?: "date" | "score";
  /** Interleave categories so the first page is a city guide, not a Kino listing. */
  diversify?: boolean;
};

// Withdrawn events linger in the DB until the next scrape. Filter them at read
// time too, so the feed never advertises a cancelled show. This SQL prefilter
// covers the title-only cases; description announcements are caught in JS.
const NOT_CANCELLED = {
  NOT: {
    OR: [
      { title: { startsWith: "ODWOŁAN", mode: "insensitive" as const } },
      { title: { startsWith: "BRAK MIEJSC", mode: "insensitive" as const } },
      { title: { startsWith: "WYPRZEDAN", mode: "insensitive" as const } },
    ],
  },
};

function freePriceWhere(): Prisma.EventWhereInput[] {
  return FREE_PRICE_PATTERNS.map((pattern) => ({
    price: { contains: pattern, mode: "insensitive" },
  }));
}

// Public lists change only when the scraper runs, so a short cross-request
// cache keeps repeat views off Neon without making the feed feel stale.
const LIST_CACHE = { revalidate: 60, tags: ["events"] };

// The 14-day calendar only ever shows this window. Events starting after it
// would be serialized into the RSC payload and never rendered.
const PLAN_HORIZON_DAYS = 15;

export const getPlanEvents = unstable_cache(async (): Promise<PlanEvent[]> => {
  const now = new Date();
  const horizon = new Date(now.getTime() + PLAN_HORIZON_DAYS * 24 * 60 * 60 * 1000);

  const events = await prisma.event.findMany({
    where: {
      endDate: { gte: now },
      startDate: { lte: horizon },
      ...NOT_CANCELLED,
    },
    select: {
      id: true,
      title: true,
      startDate: true,
      endDate: true,
      time: true,
      placeName: true,
      district: true,
      category: true,
      score: true,
    },
    orderBy: [{ startDate: "asc" }, { score: "desc" }],
    take: 500,
  });

  return events
    .filter((e) => !isWithdrawnTitle(e.title))
    .map((e) => ({
      id: e.id,
      title: displayTitle(e.title),
      startDate: e.startDate.toISOString(),
      endDate: e.endDate.toISOString(),
      time: e.time ?? undefined,
      placeName: e.placeName,
      district: e.district,
      category: e.category,
      score: e.score,
    }));
}, ["plan-events"], LIST_CACHE);

export const getMapEvents = unstable_cache(async (): Promise<EventData[]> => {
  const events = await prisma.event.findMany({
    where: {
      endDate: { gte: new Date() },
      coordsX: { not: null },
      coordsY: { not: null },
      ...NOT_CANCELLED,
    },
    select: {
      id: true,
      title: true,
      imageUrl: true,
      sourceUrl: true,
      startDate: true,
      endDate: true,
      time: true,
      placeName: true,
      address: true,
      district: true,
      category: true,
      source: true,
      score: true,
      price: true,
      outdoor: true,
      coordsX: true,
      coordsY: true,
    },
    orderBy: [{ score: "desc" }, { startDate: "asc" }],
    take: 4000,
  });

  return events
    .filter((e) => !isWithdrawnTitle(e.title))
    .map((e) => ({
      id: e.id,
      title: displayTitle(e.title),
      imageUrl: e.imageUrl ?? undefined,
      sourceUrl: e.sourceUrl,
      startDate: e.startDate.toISOString(),
      endDate: e.endDate.toISOString(),
      time: e.time ?? undefined,
      placeName: e.placeName,
      address: e.address ?? undefined,
      district: e.district,
      category: e.category,
      vibes: [],
      source: e.source,
      score: e.score,
      price: e.price ?? undefined,
      outdoor: e.outdoor,
      coordsX: e.coordsX ?? undefined,
      coordsY: e.coordsY ?? undefined,
    }));
}, ["map-events"], LIST_CACHE);

export const getEvents = unstable_cache(async (opts: EventQueryOpts = {}): Promise<EventData[]> => {
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 500);
  const diversify = opts.diversify === true && opts.sort === "score";
  // Diversifying needs the whole ranked pool, not just the page we return.
  const poolSize = diversify ? 500 : limit;
  const orderBy =
    opts.sort === "score"
      ? ([{ score: "desc" }, { startDate: "asc" }] as const)
      : ([{ startDate: "asc" }, { score: "desc" }] as const);

  const events = await prisma.event.findMany({
    where: { endDate: { gte: new Date() }, ...NOT_CANCELLED },
    include: { vibes: { select: { vibe: true } } },
    orderBy: orderBy as never,
    take: poolSize,
  });

  const serialized: EventData[] = events
    .filter((e) => !lastShowtimePassed(e.startDate, e.time))
    .map((e) => ({
        id: e.id,
        title: displayTitle(e.title),
        description: e.description ?? undefined,
        imageUrl: e.imageUrl ?? undefined,
        sourceUrl: e.sourceUrl,
        startDate: e.startDate.toISOString(),
        endDate: e.endDate.toISOString(),
        time: e.time ?? undefined,
        placeName: e.placeName,
        address: e.address ?? undefined,
        district: e.district,
        category: e.category,
        vibes: e.vibes.map((v) => v.vibe),
        source: e.source,
        score: e.score,
        price: e.price ?? undefined,
        outdoor: e.outdoor,
        coordsX: e.coordsX ?? undefined,
        coordsY: e.coordsY ?? undefined,
    }));

  const visible = serialized.filter((e) => !isCancelledEvent(e));
  return diversify ? diversifyFeed(visible).slice(0, limit) : visible;
}, ["events"], LIST_CACHE);

// ---------------------------------------------------------------------------
// Home rails
// ---------------------------------------------------------------------------

// The rails promise "the best 8 of this theme in Poznań", so they cannot be
// derived from the 50 cards the client happens to have loaded. Each theme is
// queried narrowly, ranked, then diversified.
const RAIL_SELECT = {
  id: true,
  title: true,
  imageUrl: true,
  startDate: true,
  endDate: true,
  time: true,
  category: true,
  placeName: true,
  score: true,
  price: true,
} as const;

type RailRow = {
  id: string;
  title: string;
  imageUrl: string | null;
  startDate: Date;
  endDate: Date;
  time: string | null;
  category: string;
  placeName: string;
  score: number;
  price: string | null;
};

function toRailEvent(e: RailRow): RailEvent {
  return {
    id: e.id,
    title: displayTitle(e.title),
    imageUrl: e.imageUrl ?? undefined,
    startDate: e.startDate.toISOString(),
    endDate: e.endDate.toISOString(),
    time: e.time ?? undefined,
    category: e.category,
    placeName: e.placeName,
    score: e.score,
    price: e.price ?? undefined,
  };
}

export const getHomeRails = unstable_cache(async (): Promise<HomeRails> => {
  const now = new Date();
  const todayKey = warsawDayKey(now);
  const { to } = weekendRange(now);
  const weekendEnd = new Date(dayStartUtc(addDaysToKey(to, 1)).getTime() - 1);
  const weekFrom = dayStartUtc(todayKey);
  const weekTo = dayStartUtc(addDaysToKey(todayKey, 7));
  const orderBy = [{ score: "desc" }, { startDate: "asc" }] as const;

  const [weekendRows, weekRows, freeRows, cultureRows] = await Promise.all([
    prisma.event.findMany({
      where: {
        endDate: { gte: now },
        startDate: { lte: weekendEnd },
        ...NOT_CANCELLED,
      },
      select: RAIL_SELECT,
      orderBy: [...orderBy],
      take: 400,
    }),
    prisma.event.findMany({
      where: {
        endDate: { gte: now },
        startDate: { gte: weekFrom, lte: weekTo },
        ...NOT_CANCELLED,
      },
      select: RAIL_SELECT,
      orderBy: [...orderBy],
      take: 300,
    }),
    prisma.event.findMany({
      where: {
        endDate: { gte: now },
        ...NOT_CANCELLED,
        OR: freePriceWhere(),
      },
      select: RAIL_SELECT,
      orderBy: [...orderBy],
      take: 100,
    }),
    prisma.event.findMany({
      where: { endDate: { gte: now }, category: { not: "Kino" }, ...NOT_CANCELLED },
      select: RAIL_SELECT,
      orderBy: [...orderBy],
      take: 400,
    }),
  ]);

  return {
    weekend: pickWeekend(weekendRows.map(toRailEvent), now),
    week: pickThisWeek(weekRows.map(toRailEvent), now),
    free: pickFree(freeRows.map(toRailEvent), now),
    culture: pickCulture(cultureRows.map(toRailEvent), now),
  };
}, ["home-rails"], LIST_CACHE);

// ---------------------------------------------------------------------------
// SEO landing pages
// ---------------------------------------------------------------------------

const LANDING_SELECT = {
  id: true,
  title: true,
  imageUrl: true,
  startDate: true,
  endDate: true,
  time: true,
  placeName: true,
  district: true,
  category: true,
  score: true,
  price: true,
} as const;

type LandingRow = {
  id: string;
  title: string;
  imageUrl: string | null;
  startDate: Date;
  endDate: Date;
  time: string | null;
  placeName: string;
  district: string;
  category: string;
  score: number;
  price: string | null;
};

function toLandingEvent(e: LandingRow): LandingEvent {
  return {
    id: e.id,
    title: displayTitle(e.title),
    imageUrl: e.imageUrl ?? undefined,
    startDate: e.startDate.toISOString(),
    endDate: e.endDate.toISOString(),
    time: e.time ?? undefined,
    placeName: e.placeName,
    district: e.district,
    category: e.category,
    score: e.score,
    price: e.price ?? undefined,
  };
}

export type LandingQuery =
  | { kind: "category"; category: string }
  | { kind: "weekend" }
  | { kind: "free" }
  | { kind: "today" }
  | { kind: "kids" };

/** Titles/descriptions that mark an event as family-friendly. */
const KIDS_OR: Prisma.EventWhereInput[] = [
  { title: { contains: "dziec", mode: "insensitive" } },
  { description: { contains: "dziec", mode: "insensitive" } },
  { title: { contains: "rodzinn", mode: "insensitive" } },
  { description: { contains: "rodzinn", mode: "insensitive" } },
];

export const LANDING_PAGE_LIMIT = 60;

export const getLandingEvents = unstable_cache(
  async (query: LandingQuery): Promise<LandingEvent[]> => {
    const now = new Date();
    const base: Prisma.EventWhereInput = { endDate: { gte: now }, ...NOT_CANCELLED };
    let where: Prisma.EventWhereInput = base;
    let weekend: { from: string; to: string } | null = null;
    let today: string | null = null;

    if (query.kind === "category") {
      where = { ...base, category: query.category as never };
    } else if (query.kind === "free") {
      where = { ...base, OR: freePriceWhere() };
    } else if (query.kind === "kids") {
      where = { ...base, OR: KIDS_OR };
    } else if (query.kind === "today") {
      // Everything that happens today, including multi-day exhibitions and
      // shows that started earlier in the week and run into the evening.
      today = warsawDayKey(now);
      where = {
        ...base,
        endDate: { gte: dayStartUtc(today) },
        startDate: { lte: dayStartUtc(addDaysToKey(today, 1)) },
      };
    } else {
      weekend = weekendRange(now);
      where = {
        ...base,
        endDate: { gte: dayStartUtc(weekend.from) },
        startDate: { lte: dayStartUtc(addDaysToKey(weekend.to, 1)) },
      };
    }

    const rows = await prisma.event.findMany({
      where,
      select: LANDING_SELECT,
      orderBy: [{ score: "desc" }, { startDate: "asc" }],
      // The weekend/free windows need room for the exact post-filter; one
      // category page only ever shows the ranked top.
      take: query.kind === "category" ? LANDING_PAGE_LIMIT : 400,
    });

    let events = rows
      .filter((e) => !lastShowtimePassed(e.startDate, e.time))
      .map(toLandingEvent)
      .filter((e) => !isWithdrawnTitle(e.title));

    if (query.kind === "free") {
      events = events.filter(isFreeEvent);
    } else if (query.kind === "weekend" && weekend) {
      events = events.filter(
        (e) =>
          warsawDayKey(e.startDate) <= weekend!.to &&
          warsawDayKey(e.endDate) >= weekend!.from,
      );
    } else if (query.kind === "today" && today) {
      events = events.filter(
        (e) =>
          warsawDayKey(e.startDate) <= today! &&
          warsawDayKey(e.endDate) >= today!,
      );
    }

    if (query.kind === "category") return events;
    if (query.kind === "today") {
      // A day plan reads by the clock, not by score.
      return [...events]
        .sort(
          (a, b) =>
            a.startDate.localeCompare(b.startDate) ||
            (a.time ?? "99:99").localeCompare(b.time ?? "99:99"),
        )
        .slice(0, LANDING_PAGE_LIMIT);
    }
    return diversifyFeed(events).slice(0, LANDING_PAGE_LIMIT);
  },
  ["landing-events"],
  LIST_CACHE,
);

export type LandingStats = {
  total: number;
  byCategory: Record<string, number>;
  free: number;
  weekend: number;
  today: number;
  kids: number;
};

export const getLandingStats = unstable_cache(async (): Promise<LandingStats> => {
  const now = new Date();
  const { from, to } = weekendRange(now);
  const today = warsawDayKey(now);

  const [byCategory, total, freeRows, weekendRows, todayCount, kidsCount] = await Promise.all([
    prisma.event.groupBy({
      by: ["category"],
      where: { endDate: { gte: now }, ...NOT_CANCELLED },
      _count: true,
    }),
    prisma.event.count({ where: { endDate: { gte: now }, ...NOT_CANCELLED } }),
    prisma.event.findMany({
      where: { endDate: { gte: now }, ...NOT_CANCELLED, OR: freePriceWhere() },
      select: { price: true },
      take: 500,
    }),
    prisma.event.findMany({
      where: {
        endDate: { gte: now },
        startDate: { lte: dayStartUtc(addDaysToKey(to, 1)) },
        ...NOT_CANCELLED,
      },
      select: { startDate: true, endDate: true },
      take: 2000,
    }),
    prisma.event.count({
      where: {
        endDate: { gte: dayStartUtc(today) },
        startDate: { lte: dayStartUtc(addDaysToKey(today, 1)) },
        ...NOT_CANCELLED,
      },
    }),
    prisma.event.count({
      where: { endDate: { gte: now }, ...NOT_CANCELLED, OR: KIDS_OR },
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const row of byCategory) {
    counts[row.category] = row._count;
  }

  return {
    total,
    byCategory: counts,
    free: freeRows.filter(isFreeEvent).length,
    weekend: weekendRows.filter(
      (event) =>
        warsawDayKey(event.startDate) <= to && warsawDayKey(event.endDate) >= from,
    ).length,
    today: todayCount,
    kids: kidsCount,
  };
}, ["landing-stats"], LIST_CACHE);
