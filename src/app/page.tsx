import type { Metadata } from "next";
import { getEvents, getHomeRails } from "@/lib/events-server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import HomeClient from "./home-client";

export const dynamic = "force-dynamic";

const HOME_TITLE = "Wydarzenia w Poznaniu — co robić dziś i w weekend";
const HOME_DESCRIPTION =
  "Wydarzenia w Poznaniu na dziś, jutro i weekend: koncerty, spektakle, wystawy, kino i darmowe wydarzenia. Kuratorowany kalendarz miasta, aktualizowany codziennie.";

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: "/",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "POznaj — wydarzenia w Poznaniu",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: ["/opengraph-image"],
  },
};

export default async function HomePage() {
  const session = await auth();

  const [events, total, rails] = await Promise.all([
    getEvents({ limit: 50, sort: "score", diversify: true }),
    prisma.event.count({
      where: {
        endDate: { gte: new Date() },
        NOT: { title: { startsWith: "ODWOŁAN" } },
      },
    }),
    getHomeRails(),
  ]);

  const ids = events.map((e) => e.id);
  let initialSavedIds: string[] = [];
  let initialSavedSlots: Record<string, string[]> = {};

  if (session?.user?.id && ids.length > 0) {
    const rows = await prisma.attendance.findMany({
      where: { userId: session.user.id, eventId: { in: ids }, status: "SAVED" },
      select: { eventId: true, timeSlot: true },
    });

    initialSavedIds = Array.from(new Set(rows.map((r) => r.eventId)));
    initialSavedSlots = rows.reduce<Record<string, string[]>>((acc, row) => {
      if (!row.timeSlot) return acc;
      acc[row.eventId] = [...(acc[row.eventId] ?? []), row.timeSlot];
      return acc;
    }, {});
  }

  const structuredData = JSON.stringify([
    websiteJsonLd(),
    organizationJsonLd(),
  ]).replace(/</g, "\\u003c");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />
      <HomeClient
        initialEvents={events}
        initialTotal={total}
        initialRails={rails}
        initialSavedIds={initialSavedIds}
        initialSavedSlots={initialSavedSlots}
      />
    </>
  );
}
