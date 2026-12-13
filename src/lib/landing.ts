// SEO landing pages: category and theme pages that answer "co się dzieje w
// Poznaniu" for search. The copy lives here so metadata, breadcrumbs and the
// visible page cannot drift apart.

import type { LandingEvent } from "./data";
import { weekendRange } from "./feed";

export type LandingCategory = {
  /** URL segment under /wydarzenia. */
  slug: string;
  /** Category value stored on Event.category. */
  category: string;
  /** Short label used in navigation chips. */
  navLabel: string;
  h1: string;
  seoTitle: string;
  description: string;
  intro: string;
  /** One line for the hub tiles. */
  blurb: string;
  /** Section heading above the card grid. */
  listTitle: string;
};

export const LANDING_CATEGORIES: readonly LandingCategory[] = [
  {
    slug: "koncerty",
    category: "Muzyka",
    navLabel: "Koncerty",
    h1: "Koncerty w Poznaniu",
    seoTitle: "Koncerty w Poznaniu — najbliższe wydarzenia",
    description:
      "Najbliższe koncerty w Poznaniu: klubowe gigi, festiwale, recitale i muzyka klasyczna. Terminy, miejsca i bilety w jednym miejscu.",
    intro:
      "Klubowe koncerty na Jeżycach, duże festiwale, recitale i wieczory z muzyką klasyczną. Oto nadchodzące koncerty w Poznaniu — uporządkowane według tego, co naprawdę warto zobaczyć.",
    blurb: "Kluby, festiwale, recitale",
    listTitle: "Najbliższe koncerty",
  },
  {
    slug: "spektakle",
    category: "Teatr",
    navLabel: "Spektakle",
    h1: "Spektakle w Poznaniu",
    seoTitle: "Spektakle teatralne w Poznaniu",
    description:
      "Repertuar poznańskich teatrów: dramaty, komedie, spektakle dla dzieci i eksperymenty sceniczne. Sprawdź najbliższe terminy.",
    intro:
      "Od klasyki na dużych scenach po kameralne eksperymenty — najbliższe spektakle w Poznaniu w jednym miejscu. Wybierz wieczór i sprawdź, gdzie są jeszcze bilety.",
    blurb: "Duże sceny i kameralne",
    listTitle: "Najbliższe spektakle",
  },
  {
    slug: "wystawy",
    category: "Sztuka",
    navLabel: "Wystawy",
    h1: "Wystawy w Poznaniu",
    seoTitle: "Wystawy w Poznaniu — co zobaczyć",
    description:
      "Wystawy w Poznaniu: sztuka dawna, fotografia, design i eksperymenty. Sprawdź, co warto zobaczyć w muzeach i galeriach.",
    intro:
      "Muzea, galerie i niezależne przestrzenie. Zbieramy wystawy, które trwają lub startują w najbliższych dniach — także te, na które wstęp jest wolny.",
    blurb: "Muzea, galerie, fotografia",
    listTitle: "Wystawy do zobaczenia",
  },
  {
    slug: "warsztaty",
    category: "Warsztaty",
    navLabel: "Warsztaty",
    h1: "Warsztaty w Poznaniu",
    seoTitle: "Warsztaty w Poznaniu — zapisy i terminy",
    description:
      "Warsztaty w Poznaniu: rzemiosło, ceramika, gotowanie, fotografia i spotkania twórcze. Sprawdź terminy i zapisy.",
    intro:
      "Rzemiosło, ceramika, gotowanie, fotografia — warsztaty, na których wychodzisz z czymś własnym. Sprawdź najbliższe terminy i zapisy.",
    blurb: "Zrób coś własnego",
    listTitle: "Najbliższe warsztaty",
  },
  {
    slug: "kino",
    category: "Kino",
    navLabel: "Kino",
    h1: "Kino w Poznaniu",
    seoTitle: "Kino w Poznaniu — repertuar i seanse",
    description:
      "Repertuar poznańskich kin: premiery, kino artystyczne i pokazy specjalne. Sprawdź filmy i godziny seansów.",
    intro:
      "Premiery, kino artystyczne i pokazy specjalne. Repertuar poznańskich kin z godzinami seansów, zebrany w jednym miejscu — bez przekopywania pięciu stron.",
    blurb: "Premiery i kino artystyczne",
    listTitle: "Repertuar kin",
  },
] as const;

export const LANDING_NAV: readonly { href: string; label: string }[] = [
  { href: "/wydarzenia", label: "Wydarzenia" },
  { href: "/dzisiaj", label: "Dziś" },
  ...LANDING_CATEGORIES.map((category) => ({
    href: `/wydarzenia/${category.slug}`,
    label: category.navLabel,
  })),
  { href: "/weekend", label: "Weekend" },
  { href: "/darmowe", label: "Za darmo" },
  { href: "/dla-dzieci", label: "Dla dzieci" },
  { href: "/miejsca", label: "Miejsca" },
];

/** Polish plural for whole phrases: "1 wydarzenie", "4 wydarzenia", "12 wydarzeń". */
export function eventCountLabel(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (count === 1) return "1 wydarzenie";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} wydarzenia`;
  }
  return `${count} wydarzeń`;
}

/** Shared social card: the root file-based OG image, inherited explicitly. */
export const LANDING_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "POznaj — wydarzenia w Poznaniu",
} as const;

export function findLandingCategory(slug: string): LandingCategory | undefined {
  return LANDING_CATEGORIES.find((category) => category.slug === slug);
}

export function landingCategoryPath(slug: string): string {
  return `/wydarzenia/${slug}`;
}

/** Links shown under every landing page, minus the page itself. */
export function relatedLandingLinks(currentPath?: string): { href: string; label: string }[] {
  return LANDING_NAV.filter((link) => link.href !== currentPath);
}

// ---------------------------------------------------------------------------
// Weekend dates
// ---------------------------------------------------------------------------

const PL_MONTH_GENITIVE = [
  "stycznia",
  "lutego",
  "marca",
  "kwietnia",
  "maja",
  "czerwca",
  "lipca",
  "sierpnia",
  "września",
  "października",
  "listopada",
  "grudnia",
];

function keyParts(key: string): { year: number; month: number; day: number } {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month, day };
}

/** "11–13 grudnia 2026", "28 listopada – 1 grudnia 2026" or a year-spanning range. */
export function weekendLabel(now: Date): string {
  const { from, to } = weekendRange(now);
  const start = keyParts(from);
  const end = keyParts(to);
  const startMonth = PL_MONTH_GENITIVE[start.month - 1];
  const endMonth = PL_MONTH_GENITIVE[end.month - 1];

  if (start.year !== end.year) {
    return `${start.day} ${startMonth} ${start.year} – ${end.day} ${endMonth} ${end.year}`;
  }
  if (start.month !== end.month) {
    return `${start.day} ${startMonth} – ${end.day} ${endMonth} ${end.year}`;
  }
  return `${start.day}–${end.day} ${startMonth} ${end.year}`;
}

/** "niedziela, 13 grudnia 2026" — the day the /dzisiaj page covers. */
const TODAY_FORMAT = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "Europe/Warsaw",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function todayLabel(now: Date): string {
  return TODAY_FORMAT.format(now);
}

// ---------------------------------------------------------------------------
// Structured data
// ---------------------------------------------------------------------------

export type LandingCrumb = { name: string; href: string };

export function breadcrumbJsonLd(crumbs: readonly LandingCrumb[], siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: `${siteUrl}${crumb.href === "/" ? "" : crumb.href}`,
    })),
  };
}

export function itemListJsonLd(name: string, events: readonly LandingEvent[], siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: events.length,
    itemListElement: events.map((event, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Event",
        name: event.title,
        startDate: event.startDate,
        endDate: event.endDate,
        url: `${siteUrl}/event/${event.id}`,
        ...(event.imageUrl ? { image: event.imageUrl } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: {
          "@type": "Place",
          name: event.placeName,
          address: {
            "@type": "PostalAddress",
            addressLocality: "Poznań",
            addressRegion: "Wielkopolskie",
            addressCountry: "PL",
          },
        },
      },
    })),
  };
}
