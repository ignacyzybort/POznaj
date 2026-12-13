import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { getVenueSlug } from "@/lib/slug";
import { SITE_URL } from "@/lib/site";
import { LANDING_CATEGORIES } from "@/lib/landing";

// Google re-fetches the sitemap regularly; revalidate hourly instead of
// rebuilding the event/venue list on every crawl.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/plan`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/wydarzenia`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/weekend`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/darmowe`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/dzisiaj`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/dla-dzieci`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/miejsca`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    ...LANDING_CATEGORIES.map((category) => ({
      url: `${SITE_URL}/wydarzenia/${category.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/mapa`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
  ];

  try {
    const events = await prisma.event.findMany({
      where: { endDate: { gte: now } },
      select: { id: true, placeName: true, updatedAt: true },
      orderBy: { startDate: "asc" },
      take: 5000,
    });

    const eventRoutes: MetadataRoute.Sitemap = events.map((event) => ({
      url: `${SITE_URL}/event/${event.id}`,
      lastModified: event.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    const venues = new Map<string, Date>();
    for (const event of events) {
      const slug = getVenueSlug(event.placeName);
      const previous = venues.get(slug);
      if (!previous || event.updatedAt > previous) venues.set(slug, event.updatedAt);
    }

    const venueRoutes: MetadataRoute.Sitemap = [...venues.entries()].map(([slug, updatedAt]) => ({
      url: `${SITE_URL}/miejsca/${encodeURIComponent(slug)}`,
      lastModified: updatedAt,
      changeFrequency: "weekly",
      priority: 0.6,
    }));

    return [...staticRoutes, ...eventRoutes, ...venueRoutes];
  } catch (error) {
    console.error("[sitemap] failed to load events:", error);
    return staticRoutes;
  }
}
