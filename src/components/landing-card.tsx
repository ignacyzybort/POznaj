import Link from "next/link";
import EventArt from "@/components/event-art";
import { relWhen } from "@/lib/date";
import { isFreeEvent } from "@/lib/feed";
import type { LandingEvent } from "@/lib/data";

// Server-rendered card for SEO landing pages: a real link, a poster and no
// interactive save button that would need hydration for sixty cards.
export default function LandingCard({ event }: { event: LandingEvent }) {
  const slots = event.time?.split(",").map((slot) => slot.trim()).filter(Boolean) ?? [];
  const timeLabel =
    slots.length > 1
      ? `${slots.length} ${slots.length < 5 ? "seanse" : "seansów"}`
      : slots[0] ?? "cały dzień";
  const free = isFreeEvent(event);

  return (
    <Link
      href={`/event/${event.id}`}
      className="pz-card pz-card-lift"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        color: "inherit",
        textDecoration: "none",
      }}
    >
      <EventArt event={event} height={150} />
      <div style={{ padding: "12px 14px 14px", display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
        <span className="pz-eyebrow" style={{ letterSpacing: "0.06em" }}>
          {relWhen(event.startDate, event.endDate)} · {timeLabel}
        </span>
        <h3
          className="pz-display"
          style={{
            margin: 0,
            fontSize: 20,
            fontWeight: 400,
            letterSpacing: "-0.025em",
            lineHeight: 1.08,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {event.title}
        </h3>
        <div
          style={{
            marginTop: "auto",
            paddingTop: 6,
            display: "flex",
            alignItems: "center",
            gap: 6,
            color: "var(--ink-3)",
            fontSize: 13,
            minWidth: 0,
          }}
        >
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {event.placeName}
          </span>
          {event.district && event.district !== "Inny" && (
            <>
              <span aria-hidden="true" style={{ opacity: 0.5 }}>·</span>
              <span style={{ flexShrink: 0 }}>{event.district}</span>
            </>
          )}
          {event.price && (
            <>
              <span aria-hidden="true" style={{ opacity: 0.5 }}>·</span>
              <span
                style={{
                  flexShrink: 0,
                  color: free ? "var(--sage)" : undefined,
                  fontWeight: free ? 600 : undefined,
                }}
              >
                {free ? "Za darmo" : event.price}
              </span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
