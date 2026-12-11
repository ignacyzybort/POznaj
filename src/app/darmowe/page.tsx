import type { Metadata } from "next";
import LandingPage from "@/components/landing-page";
import { LANDING_PAGE_LIMIT, getLandingEvents } from "@/lib/events-server";
import { SITE_URL } from "@/lib/site";
import {
  LANDING_OG_IMAGE,
  breadcrumbJsonLd,
  itemListJsonLd,
  relatedLandingLinks,
} from "@/lib/landing";

export const dynamic = "force-dynamic";

const TITLE = "Darmowe wydarzenia w Poznaniu";
const DESCRIPTION =
  "Wydarzenia w Poznaniu z darmowym wstępem: wystawy, warsztaty, koncerty i spotkania. Sprawdź, co robić bez biletu.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/darmowe" },
  openGraph: { type: "website", title: TITLE, description: DESCRIPTION, url: "/darmowe", images: [LANDING_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [LANDING_OG_IMAGE.url] },
};

export default async function FreeEventsPage() {
  const events = await getLandingEvents({ kind: "free" });
  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Za darmo", href: "/darmowe" },
  ];

  return (
    <LandingPage
      breadcrumbs={breadcrumbs}
      eyebrow="Bez biletu"
      title="Darmowe wydarzenia w Poznaniu"
      intro="Dobre rzeczy w mieście nie zawsze kosztują. Wystawy, warsztaty, koncerty i spotkania, na które wstęp jest wolny — sprawdź, co robić bez biletu."
      listTitle="Za darmo w najbliższych dniach"
      emptyText="W tej chwili nie znaleźliśmy darmowych wydarzeń — zobacz cały kalendarz."
      events={events}
      capped={events.length >= LANDING_PAGE_LIMIT}
      related={[...relatedLandingLinks("/darmowe"), { href: "/plan", label: "Kalendarz wydarzeń" }]}
      jsonLd={[
        breadcrumbJsonLd(breadcrumbs, SITE_URL),
        itemListJsonLd("Darmowe wydarzenia w Poznaniu", events.slice(0, 24), SITE_URL),
      ]}
    />
  );
}
