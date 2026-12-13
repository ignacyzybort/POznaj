// Search-facing helpers: canonical event snippets and the site-wide
// structured data. Keeping the copy in one place means metadata, JSON-LD and
// the visible page cannot drift apart.

import { displayTitle } from "./feed";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

export interface SeoEvent {
  id: string;
  title: string;
  description: string | null;
  startDate: Date;
  endDate: Date;
  time: string | null;
  placeName: string;
  category: string;
  price: string | null;
}

const CATEGORY_LABEL: Record<string, string> = {
  Muzyka: "koncert",
  Kino: "seans filmowy",
  Teatr: "spektakl",
  Sztuka: "wystawa",
  Warsztaty: "warsztaty",
  Sport: "wydarzenie sportowe",
  Konferencje: "konferencja",
  Jedzenie: "wydarzenie kulinarne",
  Inne: "wydarzenie",
};

const DATE_FORMAT = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  day: "numeric",
  month: "long",
  year: "numeric",
});

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function dateLabel(startDate: Date, endDate: Date): string {
  const start = DATE_FORMAT.format(startDate);
  const end = DATE_FORMAT.format(endDate);
  return start === end ? start : `${start} – ${end}`;
}

/** Event title plus the venue when it fits without pushing the SERP snippet out. */
export function eventSeoTitle(event: Pick<SeoEvent, "title" | "placeName">): string {
  const base = displayTitle(event.title).trim();
  const venue = clean(event.placeName);
  if (!venue) return base;
  if (base.toLocaleLowerCase("pl").includes(venue.toLocaleLowerCase("pl"))) return base;

  const suffix = ` — ${venue}`;
  return base.length + suffix.length <= 52 ? `${base}${suffix}` : base;
}

/**
 * A 150–160 character description assembled from fields we always have, then
 * topped up with the source copy. Scraped blurbs alone are often 20–40 chars,
 * which is too thin for event-result snippets.
 */
export function eventSeoDescription(event: SeoEvent): string {
  const title = displayTitle(event.title).trim();
  const venue = clean(event.placeName) || "Poznań";
  const category = CATEGORY_LABEL[event.category] ?? "wydarzenie";
  const when = dateLabel(new Date(event.startDate), new Date(event.endDate));
  const time = event.time ? `, godz. ${event.time}` : "";
  const price = clean(event.price);
  const pricePart = price ? ` Wstęp: ${price}.` : "";

  // Avoid "w Galeria Śluza": put the venue in parentheses and keep the city
  // phrase separate. Skip the category when the title already starts with it
  // ("Wystawa … — wystawa w Poznaniu" reads badly).
  const categoryPart = title.toLocaleLowerCase("pl").startsWith(category)
    ? "w Poznaniu"
    : `${category} w Poznaniu`;
  const lead = `${title} — ${categoryPart} (${venue}). ${when}${time}.${pricePart}`
    .replace(/\s+/g, " ")
    .trim();

  const source = clean(event.description);
  const sourceAdds =
    source.length > 0 &&
    !source.toLocaleLowerCase("pl").startsWith(title.toLocaleLowerCase("pl"));

  const candidate = `${lead}${sourceAdds ? ` ${source}` : ""} Sprawdź szczegóły i bilety.`
    .replace(/\s+/g, " ")
    .trim();

  if (candidate.length <= 158) return candidate;
  return `${candidate.slice(0, 155).replace(/\s+\S*$/, "").trimEnd()}…`;
}

export function eventBreadcrumbJsonLd(event: Pick<SeoEvent, "id" | "title">) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Strona główna", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Wydarzenia", item: `${SITE_URL}/wydarzenia` },
      {
        "@type": "ListItem",
        position: 3,
        name: displayTitle(event.title),
        item: `${SITE_URL}/event/${event.id}`,
      },
    ],
  };
}

const LOGO = {
  "@type": "ImageObject",
  url: `${SITE_URL}/icons/icon-512.png`,
  width: 512,
  height: 512,
};

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: LOGO,
    description: SITE_DESCRIPTION,
    areaServed: { "@type": "City", name: "Poznań" },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "pl-PL",
    description: SITE_DESCRIPTION,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: LOGO,
    },
  };
}
