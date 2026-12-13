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

const TITLE = "Wydarzenia dla dzieci w Poznaniu — co robić z dzieckiem";
const DESCRIPTION =
  "Spektakle, warsztaty, wystawy i wydarzenia rodzinne w Poznaniu. Sprawdź, co robić z dzieckiem w weekend i w tygodniu — terminy, miejsca i bilety.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/dla-dzieci" },
  openGraph: { type: "website", title: TITLE, description: DESCRIPTION, url: "/dla-dzieci", images: [LANDING_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [LANDING_OG_IMAGE.url] },
};

export default async function KidsPage() {
  const events = await getLandingEvents({ kind: "kids" });
  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Dla dzieci", href: "/dla-dzieci" },
  ];

  return (
    <LandingPage
      breadcrumbs={breadcrumbs}
      eyebrow="Z dzieckiem"
      title="Wydarzenia dla dzieci w Poznaniu"
      intro="Spektakle, warsztaty, wystawy i spotkania, na które można przyjść z dzieckiem. Wybrane tak, żeby najmłodsi nie nudzili się ani przez chwilę — sprawdź terminy i bilety."
      listTitle="Najbliższe wydarzenia dla dzieci"
      emptyText="W tej chwili nie znaleźliśmy wydarzeń rodzinnych — zobacz cały kalendarz."
      events={events}
      capped={events.length >= LANDING_PAGE_LIMIT}
      cappedNote="Pokazujemy wybrane wydarzenia rodzinne."
      related={[
        ...relatedLandingLinks("/dla-dzieci"),
        { href: "/plan", label: "Kalendarz wydarzeń" },
      ]}
      jsonLd={[
        breadcrumbJsonLd(breadcrumbs, SITE_URL),
        itemListJsonLd("Wydarzenia dla dzieci w Poznaniu", events.slice(0, 24), SITE_URL),
      ]}
    />
  );
}
