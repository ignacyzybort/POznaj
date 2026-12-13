import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { BackIcon } from "@/components/icons";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { getVenueSlug } from "@/lib/slug";
import { breadcrumbJsonLd, eventCountLabel } from "@/lib/landing";

export const dynamic = "force-dynamic";

const TITLE = "Miejsca w Poznaniu — kluby, teatry i galerie";
const DESCRIPTION =
  "Gdzie w Poznaniu dzieje się kultura: kluby muzyczne, teatry, galerie, kina i sale koncertowe. Sprawdź nadchodzące wydarzenia w każdym miejscu.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/miejsca" },
  openGraph: {
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: "/miejsca",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "POznaj — miejsca w Poznaniu" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/opengraph-image"],
  },
};

type VenueRow = {
  slug: string;
  label: string;
  count: number;
  district: string;
  categories: string[];
};

/** Group upcoming events by venue so the directory never lists a dead room. */
const getVenues = unstable_cache(async (): Promise<VenueRow[]> => {
  const rows = await prisma.event.findMany({
    where: { endDate: { gte: new Date() } },
    select: { placeName: true, district: true, category: true },
    take: 6000,
  });

  const venues = new Map<
    string,
    { labels: Map<string, number>; count: number; districts: Map<string, number>; categories: Map<string, number> }
  >();

  for (const row of rows) {
    const placeName = row.placeName?.trim();
    // "Poznań" is the scraper fallback for an unknown address, not a venue.
    if (!placeName || placeName.toLocaleLowerCase("pl") === "poznań") continue;

    const slug = getVenueSlug(placeName);
    let venue = venues.get(slug);
    if (!venue) {
      venue = { labels: new Map(), count: 0, districts: new Map(), categories: new Map() };
      venues.set(slug, venue);
    }
    venue.count += 1;
    venue.labels.set(placeName, (venue.labels.get(placeName) ?? 0) + 1);
    if (row.district) venue.districts.set(row.district, (venue.districts.get(row.district) ?? 0) + 1);
    if (row.category) venue.categories.set(row.category, (venue.categories.get(row.category) ?? 0) + 1);
  }

  const topKey = (map: Map<string, number>) =>
    [...map.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";

  return [...venues.entries()]
    .map(([slug, venue]) => ({
      slug,
      label: topKey(venue.labels),
      count: venue.count,
      district: topKey(venue.districts),
      categories: [...venue.categories.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([category]) => category),
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pl"));
}, ["venues-directory"], { revalidate: 900, tags: ["events"] });

export default async function VenuesPage() {
  const venues = await getVenues();
  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Miejsca", href: "/miejsca" },
  ];

  const jsonLd = [
    breadcrumbJsonLd(breadcrumbs, SITE_URL),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: TITLE,
      url: `${SITE_URL}/miejsca`,
      inLanguage: "pl-PL",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: venues.length,
        itemListElement: venues.slice(0, 44).map((venue, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "Place",
            name: venue.label,
            url: `${SITE_URL}/miejsca/${encodeURIComponent(venue.slug)}`,
          },
        })),
      },
    },
  ];

  return (
    <div className="pz-scroll" style={{ position: "absolute", inset: 0, padding: "calc(16px + var(--safe-t)) 0 120px" }}>
      {jsonLd.map((data, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
        />
      ))}

      <div className="pz-page" style={{ padding: "0 18px" }}>
        <Link
          href="/"
          aria-label="Wróć na stronę główną"
          style={{
            width: 44,
            height: 44,
            borderRadius: 99,
            background: "var(--bg-soft)",
            color: "var(--ink)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            textDecoration: "none",
          }}
        >
          <BackIcon size={20} />
        </Link>

        <nav aria-label="Ścieżka nawigacji" style={{ marginTop: 20 }}>
          <ol
            style={{
              listStyle: "none",
              padding: 0,
              margin: 0,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              color: "var(--ink-4)",
            }}
          >
            {breadcrumbs.map((crumb, index) => {
              const last = index === breadcrumbs.length - 1;
              return (
                <li key={crumb.href} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {index > 0 && <span aria-hidden="true" style={{ opacity: 0.6 }}>/</span>}
                  {last ? (
                    <span aria-current="page" style={{ color: "var(--ink-3)" }}>{crumb.name}</span>
                  ) : (
                    <Link href={crumb.href} style={{ color: "inherit", textDecoration: "none" }}>
                      {crumb.name}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <header style={{ marginTop: 18, marginBottom: 28 }}>
          <div className="pz-eyebrow" style={{ marginBottom: 6 }}>Przewodnik po miejscach</div>
          <h1 className="pz-title" style={{ margin: 0, fontSize: "var(--text-3xl)" }}>
            Miejsca w Poznaniu
          </h1>
          <div className="pz-mono" style={{ marginTop: 10, fontSize: 12, color: "var(--ink-3)", letterSpacing: "0.04em" }}>
            {venues.length} miejsc z nadchodzącymi wydarzeniami
          </div>
          <p style={{ margin: "14px 0 0", maxWidth: 680, fontSize: "var(--text-sm)", lineHeight: 1.55, color: "var(--ink-3)" }}>
            Kluby, teatry, galerie, kina i sale koncertowe — wszystkie miejsca, w których dzieje się kultura.
            Wybierz miejsce i sprawdź, co grają w najbliższych tygodniach.
          </p>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
          {venues.map((venue) => (
            <Link
              key={venue.slug}
              href={`/miejsca/${encodeURIComponent(venue.slug)}`}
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
              <span className="pz-eyebrow">{eventCountLabel(venue.count)}</span>
              <span className="pz-display" style={{ fontSize: 22, letterSpacing: "-0.03em", lineHeight: 1.05 }}>
                {venue.label}
              </span>
              <span style={{ fontSize: 13, color: "var(--ink-3)", lineHeight: 1.35 }}>
                {[venue.district, ...venue.categories].filter(Boolean).join(" · ")}
              </span>
              <span className="pz-mono" style={{ marginTop: "auto", paddingTop: 8, fontSize: 11, color: "var(--ink-4)", letterSpacing: "0.04em" }}>
                Zobacz →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
