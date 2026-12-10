"use client";

import Link from "next/link";
import "./globals.css";

/**
 * Replaces the root layout when it throws, so the regular error.tsx cannot
 * render. Next's default is an English "Application error" screen; keep the
 * Polish, on-brand fallback here and import the tokens manually.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pl">
      <head>
        <title>Błąd | POznaj</title>
      </head>
      <body>
        <div
          style={{
            minHeight: "100dvh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            background: "var(--bg, #FDFCF8)",
            color: "var(--ink, #14130F)",
            textAlign: "center",
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          <div className="pz-display" style={{ fontSize: 56, marginBottom: 16 }}>
            Ups
          </div>
          <h1 className="pz-title" style={{ margin: "0 0 8px", fontSize: "var(--text-3xl, 28px)" }}>
            Coś poszło nie tak
          </h1>
          <p style={{ fontSize: 14, color: "var(--ink-3, #5A574E)", margin: "0 0 20px", maxWidth: 320 }}>
            Strona nie mogła się załadować. Spróbuj ponownie albo wróć na stronę główną.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <button
              type="button"
              onClick={reset}
              className="pz-btn primary"
              style={{ height: 44, fontSize: 13, padding: "0 24px", border: 0, cursor: "pointer" }}
            >
              Spróbuj ponownie
            </button>
            <Link
              href="/"
              className="pz-btn"
              style={{
                height: 44,
                fontSize: 13,
                padding: "0 24px",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Wróć do strony głównej
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
