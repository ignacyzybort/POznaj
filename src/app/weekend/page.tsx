import type { Metadata } from "next";
import LandingPage from "@/components/landing-page";
import { LANDING_PAGE_LIMIT, getLandingEvents } from "@/lib/events-server";
import { SITE_URL } from "@/lib/site";
import {
  LANDING_OG_IMAGE,
  breadcrumbJsonLd,
  itemListJsonLd,
  relatedLandingLinks,
  weekendLabel,
} from "@/lib/landing";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const label = weekendLabel(new Date());
  const title = "Weekend w Poznaniu — co robić";
  const description = `Co robić w Poznaniu w weekend (${label})? Koncerty, wystawy, spektakle i darmowe wydarzenia na piątek, sobotę i niedzielę.`;

  return {
    title,
    description,
    alternates: { canonical: "/weekend" },
    openGraph: { type: "website", title, description, url: "/weekend", images: [LANDING_OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [LANDING_OG_IMAGE.url] },
  };
}

export default async function WeekendPage() {
  const label = weekendLabel(new Date());
  const events = await getLandingEvents({ kind: "weekend" });
  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Weekend", href: "/weekend" },
  ];

  return (
    <LandingPage
      breadcrumbs={breadcrumbs}
      eyebrow="Piątek–niedziela"
      title="Weekend w Poznaniu"
      note={label}
      intro="Trzy dni, miasto pełne pomysłów. Najlepsze wydarzenia z piątku, soboty i niedzieli — od koncertów po spokojne wystawy. Wszystko w jednym miejscu, bez przekopywania dziesięciu stron."
      listTitle="Na ten weekend"
      emptyText="Ten weekend jeszcze się rozkręca — sprawdź cały kalendarz wydarzeń."
      events={events}
      capped={events.length >= LANDING_PAGE_LIMIT}
      related={[...relatedLandingLinks("/weekend"), { href: "/plan", label: "Kalendarz wydarzeń" }]}
      jsonLd={[
        breadcrumbJsonLd(breadcrumbs, SITE_URL),
        itemListJsonLd(`Weekend w Poznaniu (${label})`, events.slice(0, 24), SITE_URL),
      ]}
    />
  );
}
