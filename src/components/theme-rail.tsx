"use client";

import { useState } from "react";
import type { EventData, HomeRails } from "@/lib/data";
import { warsawDayKey, weekendRange } from "@/lib/feed";
import RailCard, { type RailCardEvent } from "@/components/rail-card";
import TiltCard from "@/components/tilt-card";

type TabId = "personal" | "weekend" | "week" | "free" | "culture";

const TABS: { id: TabId; label: string }[] = [
  { id: "personal", label: "Dla Ciebie" },
  { id: "weekend", label: "Na weekend" },
  { id: "week", label: "Najbliższe dni" },
  { id: "free", label: "Za darmo" },
  { id: "culture", label: "Kultura" },
];

function initialTab(hasPersonal: boolean, now: Date): TabId {
  if (hasPersonal) return "personal";
  const { from, to } = weekendRange(now);
  const key = warsawDayKey(now);
  return key >= from && key <= to ? "weekend" : "week";
}

/**
 * One rail, several lenses. The picks are computed on the server from the
 * whole catalogue, so "Za darmo" is not limited to whatever is already loaded
 * in the feed.
 */
export default function ThemeRail({
  rails,
  personal,
  now,
}: {
  rails: HomeRails;
  personal?: EventData[] | null;
  now: Date;
}) {
  const [tab, setTab] = useState<TabId>(() => initialTab((personal?.length ?? 0) > 0, now));

  const lists: Record<TabId, RailCardEvent[]> = {
    personal: personal ?? [],
    weekend: rails.weekend,
    week: rails.week,
    free: rails.free,
    culture: rails.culture,
  };

  const visibleTabs = TABS.filter((candidate) => lists[candidate.id].length > 0);
  if (visibleTabs.length === 0) return null;

  const active = visibleTabs.some((candidate) => candidate.id === tab) ? tab : visibleTabs[0].id;
  const picks = lists[active];

  return (
    <section style={{ padding: "12px 0 6px" }}>
      <div
        style={{
          padding: "0 18px",
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <h2
          className="pz-display pz-section-head"
          style={{ margin: 0, fontSize: 26, letterSpacing: "-0.03em", lineHeight: 1 }}
        >
          Polecane
        </h2>
        <span className="pz-eyebrow" style={{ fontSize: 9.5 }}>
          {picks.length} {picks.length === 1 ? "propozycja" : picks.length < 5 ? "propozycje" : "propozycji"}
        </span>
      </div>

      <div
        className="pz-scroll-x"
        style={{
          display: "flex",
          gap: 8,
          padding: "0 18px 12px",
        }}
      >
        {visibleTabs.map((candidate) => (
          <button
            key={candidate.id}
            className="pz-chip pz-chip-spring"
            aria-pressed={active === candidate.id}
            data-active={active === candidate.id ? "true" : undefined}
            onClick={() => setTab(candidate.id)}
            style={{ whiteSpace: "nowrap" }}
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <div
        key={active}
        className="pz-scroll-x"
        style={{
          display: "flex",
          gap: 14,
          padding: "0 18px 14px",
        }}
      >
        {picks.map((event) => (
          <TiltCard key={event.id}>
            <RailCard event={event} />
          </TiltCard>
        ))}
      </div>
    </section>
  );
}
