"use client";

import Link from "next/link";
import type { EventData } from "@/lib/data";
import { relWhen } from "@/lib/date";
import { displayTitle } from "@/lib/feed";
import { categoryGradient } from "@/lib/visuals";
import EventArt from "@/components/event-art";

// Recommendations arrive without endDate/time; both are optional here.
export type RailCardEvent = Pick<
  EventData,
  "id" | "title" | "category" | "startDate" | "imageUrl"
> &
  Partial<Pick<EventData, "endDate" | "time">>;

/**
 * Compact poster used by the horizontal rails. Unlike the old div-with-role,
 * this is a real link so it is crawlable, middle-clickable and keyboard-native.
 */
export default function RailCard({ event }: { event: RailCardEvent }) {
  const title = displayTitle(event.title);
  return (
    <Link
      href={`/event/${event.id}`}
      aria-label={title}
      style={{
        display: "block",
        position: "relative",
        width: "min(312px, 85vw)",
        height: "min(200px, 52vw)",
        flexShrink: 0,
        borderRadius: 22,
        overflow: "hidden",
        boxShadow: "var(--shadow-sm)",
        color: "white",
        textDecoration: "none",
      }}
    >
      <EventArt event={event} height={200} forceArt={!event.imageUrl} />
      <span
        aria-hidden="true"
        style={{ position: "absolute", inset: 0, background: categoryGradient() }}
      />
      <span
        style={{
          position: "absolute",
          left: 12,
          right: 12,
          bottom: 12,
          display: "block",
        }}
      >
        <span
          className="pz-display"
          style={{
            display: "block",
            margin: 0,
            fontSize: 21,
            fontWeight: 400,
            letterSpacing: "-0.025em",
            lineHeight: 1.02,
            color: "white",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {title}
        </span>
        <span
          style={{
            display: "block",
            fontSize: 12,
            opacity: 0.85,
            marginTop: 4,
            fontWeight: 500,
            color: "white",
          }}
        >
          {relWhen(event.startDate, event.endDate)} · {event.time ?? "cały dzień"}
        </span>
      </span>
    </Link>
  );
}
