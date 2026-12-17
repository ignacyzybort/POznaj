import type { Metadata } from "next";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";
import { displayTitle } from "@/lib/feed";
import {
  eventBreadcrumbJsonLd,
  eventSeoDescription,
  eventSeoTitle,
} from "@/lib/seo";
import { notFound } from "next/navigation";
import EventDetailClient, { type InitialEvent } from "./event-detail-client";

export const dynamic = "force-dynamic";

const getEvent = cache(async (id: string) =>
  prisma.event.findUnique({
    where: { id },
    include: { vibes: { select: { vibe: true } } },
  }),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const event = await getEvent(id);

  if (!event) {
    // Throw before streaming starts so the response is a real HTTP 404. The
    // page also calls notFound(), but by then a loading.tsx Suspense boundary
    // would already have flushed a 200. That is why this segment deliberately
    // has no loading.tsx (and the root one was removed).
    notFound();
  }

  const title = eventSeoTitle(event);
  const description = eventSeoDescription(event);

  return {
    title,
    description,
    alternates: { canonical: `/event/${event.id}` },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/event/${event.id}`,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

function eventJsonLd(event: Awaited<ReturnType<typeof getEvent>>) {
  if (!event) return null;

  const isFree = /darmow|free|bezpłatn|0\s*zł/i.test(event.price ?? "");

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: displayTitle(event.title),
    description: event.description ?? undefined,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: `${SITE_URL}/event/${event.id}`,
    image: event.imageUrl ? [event.imageUrl] : [`${SITE_URL}/opengraph-image`],
    inLanguage: "pl",
    isAccessibleForFree: isFree || undefined,
    location: {
      "@type": "Place",
      name: event.placeName,
      address: {
        "@type": "PostalAddress",
        streetAddress: event.address ?? undefined,
        addressLocality: "Poznań",
        addressRegion: "Wielkopolskie",
        addressCountry: "PL",
      },
      geo:
        event.coordsX != null && event.coordsY != null
          ? {
              "@type": "GeoCoordinates",
              latitude: event.coordsX,
              longitude: event.coordsY,
            }
          : undefined,
    },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const event = await getEvent(id);

  if (!event) notFound();

  const similarRaw = await prisma.event.findMany({
    where: {
      id: { not: id },
      category: event.category,
      endDate: { gte: new Date() },
    },
    orderBy: { score: "desc" },
    take: 4,
  });

  const session = await auth();
  const [attendance, reminder] = session?.user?.id
    ? await Promise.all([
        prisma.attendance.findMany({
          where: { userId: session.user.id, eventId: id },
          select: { status: true, timeSlot: true },
        }),
        prisma.reminder.findUnique({
          where: { userId_eventId: { userId: session.user.id, eventId: id } },
          select: { status: true },
        }),
      ])
    : [[], null];

  const initial: InitialEvent = {
    id: event.id,
    title: displayTitle(event.title),
    description: event.description ?? undefined,
    imageUrl: event.imageUrl ?? undefined,
    sourceUrl: event.sourceUrl,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    time: event.time ?? undefined,
    placeName: event.placeName,
    address: event.address ?? undefined,
    district: event.district,
    category: event.category,
    vibes: event.vibes.map((v) => v.vibe),
    source: event.source,
    score: event.score,
    price: event.price ?? undefined,
    outdoor: event.outdoor,
    coordsX: event.coordsX ?? undefined,
    coordsY: event.coordsY ?? undefined,
  };

  const initialSimilar: InitialEvent[] = similarRaw.map((e) => ({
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
    vibes: [],
    source: e.source,
    score: e.score,
    price: e.price ?? undefined,
    outdoor: e.outdoor,
    coordsX: e.coordsX ?? undefined,
    coordsY: e.coordsY ?? undefined,
  }));

  const structuredData = [
    eventJsonLd(event),
    eventBreadcrumbJsonLd(event),
  ].filter(Boolean);

  return (
    <>
      {structuredData.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <EventDetailClient
        initial={initial}
        initialSimilar={initialSimilar}
        initialSaved={attendance.some((a) => a.status === "SAVED")}
        initialGoing={attendance.some((a) => a.status === "GOING")}
        initialReminded={Boolean(reminder && !["CANCELLED", "EXPIRED", "FAILED"].includes(reminder.status))}
      />
    </>
  );
}
