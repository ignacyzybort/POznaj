import type { ReactNode } from "react";
import Link from "next/link";
import { BackIcon } from "@/components/icons";
import LandingCard from "@/components/landing-card";
import type { LandingEvent } from "@/lib/data";
import type { LandingCrumb } from "@/lib/landing";

// Shared shell for /wydarzenia, its category pages and the weekend/free
// guides: breadcrumbs, a readable intro, a crawlable card grid and internal
// links to the sibling pages.
export default function LandingPage({
  breadcrumbs,
  eyebrow,
  title,
  intro,
  note,
  jsonLd,
  children,
  events,
  listTitle,
  emptyText,
  related,
  capped = false,
  cappedNote,
}: {
  breadcrumbs: readonly LandingCrumb[];
  eyebrow: string;
  title: string;
  intro: string;
  note?: string;
  jsonLd: readonly unknown[];
  children?: ReactNode;
  events: readonly LandingEvent[];
  listTitle: string;
  emptyText: string;
  related: readonly { href: string; label: string }[];
  /** The page shows a capped selection rather than the full catalogue. */
  capped?: boolean;
  /** Explains the cap; defaults to the "best rated" wording. */
  cappedNote?: string;
}) {
  return (
    <div
      className="pz-scroll"
      style={{ position: "absolute", inset: 0, padding: "calc(16px + var(--safe-t)) 0 120px" }}
    >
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
          <div className="pz-eyebrow" style={{ marginBottom: 6 }}>{eyebrow}</div>
          <h1 className="pz-title" style={{ margin: 0, fontSize: "var(--text-3xl)" }}>
            {title}
          </h1>
          {note && (
            <div className="pz-mono" style={{ marginTop: 10, fontSize: 12, color: "var(--ink-3)", letterSpacing: "0.04em" }}>
              {note}
            </div>
          )}
          <p style={{ margin: "14px 0 0", maxWidth: 680, fontSize: "var(--text-sm)", lineHeight: 1.55, color: "var(--ink-3)" }}>
            {intro}
          </p>
        </header>

        {children}

        <section aria-labelledby="landing-events" style={{ marginTop: children ? 32 : 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12, gap: 12 }}>
            <h2
              id="landing-events"
              className="pz-display pz-section-head"
              style={{ margin: 0, fontSize: 26, letterSpacing: "-0.03em", lineHeight: 1 }}
            >
              {listTitle}
            </h2>
            <span className="pz-num" style={{ fontSize: 12, color: "var(--ink-4)", fontWeight: 600 }}>
              {events.length}
            </span>
          </div>

          {capped && (
            <p className="pz-mono" style={{ margin: "0 0 14px", fontSize: 11, color: "var(--ink-4)", letterSpacing: "0.04em" }}>
              {cappedNote ? (
                <>
                  {cappedNote} Pełna lista jest w{" "}
                  <Link href="/plan" style={{ color: "var(--ink-2)" }}>kalendarzu</Link>.
                </>
              ) : (
                <>
                  Pokazujemy {events.length} najlepiej ocenionych — pełna lista jest w{" "}
                  <Link href="/plan" style={{ color: "var(--ink-2)" }}>kalendarzu</Link>.
                </>
              )}
            </p>
          )}

          {events.length > 0 ? (
            <div className="pz-landing-grid">
              {events.map((event) => (
                <LandingCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <div style={{ padding: "36px 16px", textAlign: "center", color: "var(--ink-3)" }}>
              <p className="pz-display" style={{ fontSize: 22, margin: "0 0 8px" }}>
                Na razie pusto
              </p>
              <p style={{ fontSize: 14, margin: "0 0 16px" }}>{emptyText}</p>
              <Link href="/plan" className="pz-btn primary" style={{ textDecoration: "none" }}>
                Zobacz kalendarz
              </Link>
            </div>
          )}
        </section>

        <nav aria-labelledby="landing-related" style={{ marginTop: 36 }}>
          <h2 id="landing-related" className="pz-eyebrow" style={{ marginBottom: 10 }}>
            Zobacz też
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {related.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="pz-chip"
                style={{ textDecoration: "none" }}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>

        <p style={{ marginTop: 36, color: "var(--ink-4)", fontSize: 12, lineHeight: 1.55 }}>
          Wydarzenia pochodzą z oficjalnych źródeł poznańskich instytucji i organizatorów.
          Bilety kupujesz bezpośrednio u nich — POznaj pomaga tylko wybrać.
        </p>
      </div>
    </div>
  );
}
