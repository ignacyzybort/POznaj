import Link from "next/link";
import { categoryColors } from "@/lib/data";

const CATEGORY_LABEL: Record<string, string> = {
  Kino: "Kino", Muzyka: "Muzyka", Sztuka: "Sztuka", Sport: "Sport",
  Teatr: "Teatr", Warsztaty: "Warsztaty", Konferencje: "Konferencje",
  Jedzenie: "Jedzenie", Inne: "Inne",
};

// Categories with a landing page; used to link event pages back into the
// SEO guides without turning filter tags in the search overlay into links.
const CATEGORY_LANDING: Record<string, string> = {
  Muzyka: "koncerty",
  Teatr: "spektakle",
  Sztuka: "wystawy",
  Warsztaty: "warsztaty",
  Kino: "kino",
};

export default function CategoryTag({
  cat,
  size = "sm",
  linked = false,
}: {
  cat: string;
  size?: "sm" | "md";
  linked?: boolean;
}) {
  const tone = categoryColors[cat] ?? categoryColors.Inne;
  const tag = (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      background: tone.bg, color: tone.fg,
      padding: size === "sm" ? "6px 10px" : "8px 14px",
      borderRadius: 999, fontSize: size === "sm" ? 12 : 13,
      fontWeight: 700, letterSpacing: "-0.005em", minHeight: 32,
    }}>
      {CATEGORY_LABEL[cat] ?? cat}
    </span>
  );

  const slug = linked ? CATEGORY_LANDING[cat] : undefined;
  if (!slug) return tag;
  return (
    <Link href={`/wydarzenia/${slug}`} style={{ textDecoration: "none", display: "inline-flex" }}>
      {tag}
    </Link>
  );
}
