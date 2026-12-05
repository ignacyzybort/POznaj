import Link from "next/link";
import { BackIcon } from "@/components/icons";

export default function LegalPage({
  eyebrow,
  title,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="pz-scroll"
      style={{ position: "absolute", inset: 0, padding: "calc(16px + var(--safe-t)) 0 120px" }}
    >
      <div className="pz-page" style={{ padding: "0 18px" }}>
        <Link
          href="/"
          aria-label="Wróć"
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

        <div style={{ marginTop: 24 }}>
          <div className="pz-eyebrow" style={{ marginBottom: 6 }}>{eyebrow}</div>
          <h1
            className="pz-title"
            style={{ margin: 0, fontSize: "var(--text-3xl)", fontWeight: 400, letterSpacing: "-0.035em" }}
          >
            {title}
          </h1>
          <p className="pz-eyebrow" style={{ marginTop: 10, color: "var(--ink-4)" }}>
            Ostatnia aktualizacja: {updated}
          </p>
        </div>

        <div className="pz-legal" style={{ marginTop: 28 }}>{children}</div>
      </div>
    </div>
  );
}
