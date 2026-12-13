import type { Metadata } from "next";
import Link from "next/link";
import LandingPage from "@/components/landing-page";
import { getEvents, getLandingStats } from "@/lib/events-server";
import { SITE_URL } from "@/lib/site";
import {
  LANDING_CATEGORIES,
  LANDING_OG_IMAGE,
  breadcrumbJsonLd,
  eventCountLabel,
  itemListJsonLd,
  relatedLandingLinks,
  weekendLabel,
} from "@/lib/landing";

export const dynamic = "force-dynamic";

const TITLE = "Kalendarz wydarzeń w Poznaniu — co się dzieje";
const DESCRIPTION =
  "Co się dzieje w Poznaniu? Koncerty, spektakle, wystawy, warsztaty i kino — wybrane wydarzenia na najbliższe dni i weekend.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/wydarzenia" },
  openGraph: { type: "website", title: TITLE, description: DESCRIPTION, url: "/wydarzenia", images: [LANDING_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [LANDING_OG_IMAGE.url] },
};

export default async function EventsHubPage() {
  const [stats, events] = await Promise.all([
    getLandingStats(),
    getEvents({ limit: 12, sort: "score", diversify: true }),
  ]);

  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Wydarzenia", href: "/wydarzenia" },
  ];

  return (
    <LandingPage
      breadcrumbs={breadcrumbs}
      eyebrow="Przewodnik po mieście"
      title="Wydarzenia w Poznaniu"
      note={`${eventCountLabel(stats.total)} w mieście · aktualizowane na bieżąco`}
      intro="Miasto, które nie zasypia. Zebraliśmy najlepsze koncerty, spektakle, wystawy i warsztaty — bez śmietnika i przypadkowych wpisów. Wybierz to, co pasuje do twojego wieczoru."
      listTitle="Najbliższe wydarzenia"
      emptyText="Zajrzyj do kalendarza — właśnie teraz dzieje się więcej."
      events={events}
      related={relatedLandingLinks("/wydarzenia")}
      jsonLd={[
        breadcrumbJsonLd(breadcrumbs, SITE_URL),
        itemListJsonLd("Wydarzenia w Poznaniu", events.slice(0, 24), SITE_URL),
      ]}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 12,
        }}
      >
        {LANDING_CATEGORIES.map((category) => {
          const count = stats.byCategory[category.category] ?? 0;
          return (
            <Link
              key={category.slug}
              href={`/wydarzenia/${category.slug}`}
              className="pz-card pz-card-lift"
              style={{
                padding: "16px 16px 18px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
                color: "inherit",
                textDecoration: "none",
                minHeight: 128,
              }}
            >
              <span className="pz-eyebrow">{eventCountLabel(count)}</span>
              <span className="pz-display" style={{ fontSize: 24, letterSpacing: "-0.03em", lineHeight: 1.05 }}>
                {category.navLabel}
              </span>
              <span style={{ fontSize: 13, color: "var(--ink-3)", lineHeight: 1.35 }}>{category.blurb}</span>
              <span className="pz-mono" style={{ marginTop: "auto", paddingTop: 8, fontSize: 11, color: "var(--ink-4)", letterSpacing: "0.04em" }}>
                Zobacz →
              </span>
            </Link>
          );
        })}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 12,
          marginTop: 12,
        }}
      >
        <Link
          href="/weekend"
          className="pz-card pz-card-lift"
          style={{ padding: "16px 16px 18px", display: "flex", flexDirection: "column", gap: 6, color: "inherit", textDecoration: "none" }}
        >
          <span className="pz-eyebrow">{eventCountLabel(stats.weekend)}</span>
          <span className="pz-display" style={{ fontSize: 22, letterSpacing: "-0.03em" }}>Weekend w Poznaniu</span>
          <span style={{ fontSize: 13, color: "var(--ink-3)" }}>{weekendLabel(new Date())} — co robić w piątek, sobotę i niedzielę.</span>
        </Link>
        <Link
          href="/darmowe"
          className="pz-card pz-card-lift"
          style={{ padding: "16px 16px 18px", display: "flex", flexDirection: "column", gap: 6, color: "inherit", textDecoration: "none" }}
        >
          <span className="pz-eyebrow">{eventCountLabel(stats.free)}</span>
          <span className="pz-display" style={{ fontSize: 22, letterSpacing: "-0.03em" }}>Za darmo</span>
          <span style={{ fontSize: 13, color: "var(--ink-3)" }}>Wystawy, warsztaty i koncerty bez biletu.</span>
        </Link>
        <Link
          href="/dzisiaj"
          className="pz-card pz-card-lift"
          style={{ padding: "16px 16px 18px", display: "flex", flexDirection: "column", gap: 6, color: "inherit", textDecoration: "none" }}
        >
          <span className="pz-eyebrow">{eventCountLabel(stats.today)}</span>
          <span className="pz-display" style={{ fontSize: 22, letterSpacing: "-0.03em" }}>Dziś w Poznaniu</span>
          <span style={{ fontSize: 13, color: "var(--ink-3)" }}>Plan na dziś — od porannych warsztatów po wieczorne koncerty.</span>
        </Link>
        <Link
          href="/dla-dzieci"
          className="pz-card pz-card-lift"
          style={{ padding: "16px 16px 18px", display: "flex", flexDirection: "column", gap: 6, color: "inherit", textDecoration: "none" }}
        >
          <span className="pz-eyebrow">{eventCountLabel(stats.kids)}</span>
          <span className="pz-display" style={{ fontSize: 22, letterSpacing: "-0.03em" }}>Dla dzieci</span>
          <span style={{ fontSize: 13, color: "var(--ink-3)" }}>Spektakle, warsztaty i wydarzenia rodzinne.</span>
        </Link>
      </div>
    </LandingPage>
  );
}
