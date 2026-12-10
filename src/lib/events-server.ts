import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { EventData, HomeRails, PlanEvent, RailEvent } from "@/lib/data";
import { lastShowtimePassed } from "@/lib/warsaw-time";
import {
  addDaysToKey,
  dayStartUtc,
  displayTitle,
  diversifyFeed,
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
// time too, so the feed never advertises a cancelled show.
const NOT_CANCELLED = { NOT: { title: { startsWith: "ODWOŁAN" as const } } };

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

  return events.map((e) => ({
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

  return events.map((e) => ({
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

  return diversify ? diversifyFeed(serialized).slice(0, limit) : serialized;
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
        OR: [
          { price: { contains: "0 zł", mode: "insensitive" } },
          { price: { contains: "wolny", mode: "insensitive" } },
          { price: { contains: "bezpłatn", mode: "insensitive" } },
          { price: { contains: "free", mode: "insensitive" } },
        ],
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
