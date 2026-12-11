import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LandingPage from "@/components/landing-page";
import { LANDING_PAGE_LIMIT, getLandingEvents } from "@/lib/events-server";
import { SITE_URL } from "@/lib/site";
import {
  LANDING_OG_IMAGE,
  breadcrumbJsonLd,
  findLandingCategory,
  itemListJsonLd,
  relatedLandingLinks,
} from "@/lib/landing";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const category = findLandingCategory(slug);

  if (!category) {
    return { title: "Nie znaleziono kategorii", robots: { index: false, follow: false } };
  }

  const path = `/wydarzenia/${category.slug}`;
  return {
    title: category.seoTitle,
    description: category.description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      title: category.seoTitle,
      description: category.description,
      url: path,
      images: [LANDING_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: category.seoTitle,
      description: category.description,
      images: [LANDING_OG_IMAGE.url],
    },
  };
}

export default async function CategoryLandingPage({ params }: Params) {
  const { slug } = await params;
  const category = findLandingCategory(slug);
  if (!category) notFound();

  const events = await getLandingEvents({ kind: "category", category: category.category });
  const path = `/wydarzenia/${category.slug}`;
  const breadcrumbs = [
    { name: "Strona główna", href: "/" },
    { name: "Wydarzenia", href: "/wydarzenia" },
    { name: category.navLabel, href: path },
  ];

  return (
    <LandingPage
      breadcrumbs={breadcrumbs}
      eyebrow="Wydarzenia w Poznaniu"
      title={category.h1}
      intro={category.intro}
      listTitle={category.listTitle}
      emptyText="Na razie brak wydarzeń w tej kategorii. Zajrzyj do kalendarza — dzieje się więcej."
      events={events}
      capped={events.length >= LANDING_PAGE_LIMIT}
      related={relatedLandingLinks(path)}
      jsonLd={[
        breadcrumbJsonLd(breadcrumbs, SITE_URL),
        itemListJsonLd(category.h1, events.slice(0, 24), SITE_URL),
      ]}
    />
  );
}
