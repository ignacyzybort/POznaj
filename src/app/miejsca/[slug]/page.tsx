import type { Metadata } from "next";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import VenueClient from "./venue-client";
import { getVenueLabel, getVenueSearch, venuePath } from "@/lib/slug";
import { breadcrumbJsonLd, eventCountLabel } from "@/lib/landing";

function slugToLabel(slug: string): string {
  return slug
    .replace(/-/g, " ")
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, char: string) => sep + char.toUpperCase());
}

// Shared by generateMetadata and the page so a venue costs one query per
// request instead of two.
const getVenueEvents = cache(async (slug: string) => {
  const search = getVenueSearch(slug);

  const query = (where: Record<string, unknown>) =>
    prisma.event.findMany({
      where: { endDate: { gte: new Date() }, ...where } as never,
      orderBy: { startDate: "asc" },
      take: 100,
      include: {
        _count: { select: { attendance: { where: { status: "GOING" } } } },
        vibes: { select: { vibe: true } },
      },
    });

  let events = await query({ placeName: { contains: search, mode: "insensitive" } });

  // Fallback for place names whose punctuation/entities/diacritics do not
  // survive the slug round-trip: match on significant tokens instead of the
  // whole string, so new venues keep working without new slug overrides.
  if (events.length === 0) {
    const tokens = search
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length >= 3)
      .slice(0, 4);
    const labelTokens = (getVenueLabel(slug) ?? "")
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length >= 3)
      .slice(0, 4);
    const allTokens = [...new Set([...tokens, ...labelTokens])].slice(0, 4);
    if (allTokens.length > 0) {
      events = await query({ AND: allTokens.map((t) => ({ placeName: { contains: t, mode: "insensitive" } })) });
    }
  }

  return events;
});

type VenueEvents = Awaited<ReturnType<typeof getVenueEvents>>;

function venueLabel(slug: string, events: VenueEvents): string {
  return events[0]?.placeName ?? getVenueLabel(slug) ?? slugToLabel(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const events = await getVenueEvents(slug);
  const label = venueLabel(slug, events);
  const path = venuePath(slug);

  if (events.length === 0) {
    // Empty venue pages are thin content: keep them crawlable (links still
    // resolve) but out of the index.
    return {
      title: label,
      description: `Brak nadchodzących wydarzeń w ${label} w Poznaniu.`,
      alternates: { canonical: path },
      robots: { index: false, follow: true },
    };
  }

  const categories = [...new Set(events.map((e) => e.category))];
  const description =
    `${label} w Poznaniu: ${eventCountLabel(events.length)} — ${categories.slice(0, 3).join(", ")}. ` +
    "Sprawdź terminy, godziny i bilety.";
  const shortDescription = description.slice(0, 158);

  return {
    title: `${label} — wydarzenia w Poznaniu`,
    description: shortDescription,
    alternates: { canonical: path },
    openGraph: { type: "website", title: `${label} — wydarzenia`, description: shortDescription, url: path },
    twitter: { card: "summary_large_image", title: `${label} — wydarzenia`, description: shortDescription },
  };
}

function venueJsonLd(slug: string, label: string, events: VenueEvents) {
  const first = events[0];
  const path = venuePath(slug);

  const addressFor = (streetAddress: string | null | undefined) => ({
    "@type": "PostalAddress",
    streetAddress: streetAddress ?? undefined,
    addressLocality: "Poznań",
    addressRegion: "Wielkopolskie",
    addressCountry: "PL",
  });

  return {
    "@context": "https://schema.org",
    "@type": "Place",
    name: label,
    url: `${SITE_URL}${path}`,
    address: addressFor(first?.address),
    geo:
      first?.coordsX != null && first.coordsY != null
        ? {
            "@type": "GeoCoordinates",
            latitude: first.coordsX,
            longitude: first.coordsY,
          }
        : undefined,
    event: events.slice(0, 12).map((e) => ({
      "@type": "Event",
      name: e.title,
      startDate: e.startDate.toISOString(),
      endDate: e.endDate.toISOString(),
      url: `${SITE_URL}/event/${e.id}`,
      image: e.imageUrl ?? undefined,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      // Google rejects an Event without a location — this was the 89-item
      // "Brakujące pole location" report in Search Console.
      location: {
        "@type": "Place",
        name: label,
        address: addressFor(e.address ?? first?.address),
      },
    })),
  };
}

export default async function VenuePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const events = await getVenueEvents(slug);

  const serialized = events.map((e) => ({
    id: e.id,
    title: e.title,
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
    vibes: e.vibes?.map((v) => v.vibe) ?? [],
    source: e.source,
    score: e.score,
    price: e.price ?? undefined,
    outdoor: e.outdoor,
    coordsX: e.coordsX ?? undefined,
    coordsY: e.coordsY ?? undefined,
    going: e._count.attendance,
  }));

  const districts = [...new Set(events.map((e) => e.district).filter(Boolean))];
  const categories = [...new Set(events.map((e) => e.category))];
  const label = venueLabel(slug, events);
  const path = venuePath(slug);
  const structuredData = [
    venueJsonLd(slug, label, events),
    breadcrumbJsonLd(
      [
        { name: "Strona główna", href: "/" },
        { name: "Miejsca", href: "/miejsca" },
        { name: label, href: path },
      ],
      SITE_URL,
    ),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <VenueClient
        label={label}
        events={serialized}
        districts={districts}
        categories={categories}
        truncated={events.length >= 100}
      />
    </>
  );
}
