import type { Metadata } from "next";
import LandingPage from "@/components/landing-page";
import { LANDING_PAGE_LIMIT, getLandingEvents } from "@/lib/events-server";
import { SITE_URL } from "@/lib/site";
import {
  LANDING_OG_IMAGE,
  breadcrumbJsonLd,
  itemListJsonLd,
  relatedLandingLinks,
  todayLabel,
} from "@/lib/landing";

export const dynamic = "force-dynamic";

const TITLE = "Wydarzenia w Poznaniu dzisiaj — co robić dziś";
const DESCRIPTION =
  "Co robić dziś w Poznaniu? Koncerty, spektakle, wystawy, kino i warsztaty na dziś — godziny, miejsca i bilety. Kalendarz miasta aktualizowany codziennie.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/dzisiaj" },
  openGraph: { type: "website", title: TITLE, description: DESCRIPTION, url: "/dzisiaj", images: [LANDING_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [LANDING_OG_IMAGE.url] },
};

export default async function TodayPage() {
  const events = await getLandingEvents({ kind: "today" });
  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Dziś", href: "/dzisiaj" },
  ];

  return (
    <LandingPage
      breadcrumbs={breadcrumbs}
      eyebrow="Plan na dziś"
      title="Wydarzenia w Poznaniu dzisiaj"
      note={todayLabel(new Date())}
      intro="Co robić dziś w Poznaniu? Zebraliśmy wydarzenia, które dzieją się dzisiaj — od porannych warsztatów po wieczorne koncerty. Wystawy i festiwale, które trwają od kilku dni, też się liczą."
      listTitle="Dzisiaj w Poznaniu"
      emptyText="Dziś nic nie znaleźliśmy — zajrzyj do kalendarza na najbliższe dni."
      events={events}
      capped={events.length >= LANDING_PAGE_LIMIT}
      cappedNote="Pokazujemy najbliższe wydarzenia dnia."
      related={[...relatedLandingLinks("/dzisiaj"), { href: "/plan", label: "Kalendarz wydarzeń" }]}
      jsonLd={[
        breadcrumbJsonLd(breadcrumbs, SITE_URL),
        itemListJsonLd("Wydarzenia w Poznaniu dzisiaj", events.slice(0, 24), SITE_URL),
      ]}
    />
  );
}
