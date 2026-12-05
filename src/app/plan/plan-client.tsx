"use client";

import { useState, useMemo } from "react";
import { PlanEvent, categories, categoryColors, districts } from "@/lib/data";
import Link from "next/link";
import HeatMeter from "@/components/heat-meter";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import { pl } from "date-fns/locale";

export default function PlanClient({ events }: { events: PlanEvent[] }) {
  const today = startOfDay(new Date());
  const days = useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDays(today, i)),
    [today],
  );
  const [selectedDay, setSelectedDay] = useState(today);
  const [category, setCategory] = useState<string | null>(null);

  // A day shows every event happening that day — multi-day exhibitions,
  // festivals and runs stay visible from startDate to endDate, not only on
  // their first day.
  const happensOn = (e: PlanEvent, day: Date) => {
    const start = startOfDay(new Date(e.startDate));
    const end = startOfDay(new Date(e.endDate ?? e.startDate));
    const d = startOfDay(day);
    return start.getTime() <= d.getTime() && d.getTime() <= end.getTime();
  };

  // Kino is over half of the catalogue, so a category chip is the quickest
  // way to turn a dense day into something browsable.
  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of events) counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
    return categories
      .filter((c) => counts.has(c.value))
      .map((c) => ({ ...c, count: counts.get(c.value) ?? 0 }));
  }, [events]);

  const visibleEvents = useMemo(
    () => (category ? events.filter((e) => e.category === category) : events),
    [events, category]
  );

  const dayEvents = useMemo(
    () => visibleEvents.filter((e) => happensOn(e, selectedDay)),
    [visibleEvents, selectedDay]
  );

  return (
    <div className="pz-scroll" style={{ position: "absolute", inset: 0, padding: "calc(16px + var(--safe-t)) 0 100px" }}>
      <div className="pz-page" style={{ padding: "0 18px" }}>
      <div className="pz-eyebrow" style={{ marginBottom: 6 }}>Kalendarz</div>
      <h1 className="pz-title" style={{ margin: "0 0 16px", fontSize: "var(--text-3xl)" }}>
        Następne dwa tygodnie.
      </h1>

      {/* Category filter */}
      <div className="pz-scroll-x" style={{ display: "flex", gap: 8, paddingBottom: 10, marginBottom: 12 }}>
        <button
          onClick={() => setCategory(null)}
          className="pz-chip"
          data-active={category === null ? "true" : undefined}
          aria-pressed={category === null}
          style={{ flexShrink: 0 }}
        >
          Wszystkie
        </button>
        {availableCategories.map((c) => (
          <button
            key={c.value}
            onClick={() => setCategory(category === c.value ? null : c.value)}
            className="pz-chip"
            data-active={category === c.value ? "true" : undefined}
            aria-pressed={category === c.value}
            style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            {c.label}
            <span className="pz-num" style={{ fontSize: 9.5, opacity: 0.65 }}>{c.count}</span>
          </button>
        ))}
      </div>

      {/* Day strip */}
      <div className="pz-scroll-x" style={{ display: "flex", gap: 8, paddingBottom: 12, marginBottom: 20 }}>
        {days.map((day) => {
          const active = isSameDay(day, selectedDay);
          const dayCount = visibleEvents.filter((e) => happensOn(e, day)).length;
          const hasEvents = dayCount > 0;
          return (
            <button
              key={day.toISOString()}
              onClick={() => setSelectedDay(day)}
              className="pz-chip"
              data-active={active ? "true" : undefined}
              style={{ flexDirection: "column", gap: 4, padding: "10px 14px" }}
            >
              <span className="pz-eyebrow" style={{ fontSize: 9, color: active ? "var(--bg)" : "var(--ink-4)" }}>{format(day, "EEEEEE", { locale: pl })}</span>
              <span style={{ fontSize: 18, fontWeight: 700 }}>{format(day, "d")}</span>
              {hasEvents && (
                <span className="pz-num" style={{ fontSize: 8.5, fontWeight: 600, lineHeight: 1, color: active ? "var(--bg)" : "var(--ink-4)", opacity: 0.9 }}>
                  {dayCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Events for selected day */}
      {dayEvents.length === 0 ? (
        <div style={{ padding: "64px 0", textAlign: "center", color: "var(--ink-4)" }}>
          <div className="pz-display" style={{ fontSize: 40, marginBottom: 12 }}>—</div>
          <p style={{ fontSize: 15, fontWeight: 700 }}>Luz</p>
          <p style={{ fontSize: 13, marginTop: 4 }}>Idź na spacer na Cytadelę</p>
        </div>
      ) : (
        <div className="pz-plan-list" style={{ display: "grid", gap: 12 }}>
          {[...dayEvents]
            .sort((a, b) => {
              // events starting today first (by showtime), then ongoing multi-day events
              const aStarts = isSameDay(startOfDay(new Date(a.startDate)), selectedDay) ? 0 : 1;
              const bStarts = isSameDay(startOfDay(new Date(b.startDate)), selectedDay) ? 0 : 1;
              if (aStarts !== bStarts) return aStarts - bStarts;
              const at = a.time ?? "99:99";
              const bt = b.time ?? "99:99";
              return at.localeCompare(bt) || a.title.localeCompare(b.title, "pl");
            })
            .map((ev) => {
              const showtimes = ev.time?.split(",").map((t) => t.trim()).filter(Boolean) ?? [];
              return (
              <Link
                key={ev.id}
                href={`/event/${ev.id}`}
                style={{ display: "flex", gap: 14, padding: 12, borderRadius: 22, background: "var(--bg-elev)", boxShadow: "var(--shadow-sm)", textDecoration: "none", color: "inherit", position: "relative", overflow: "hidden" }}
              >
                <div style={{ position: "absolute", left: 0, top: 0, width: 4, height: "100%", background: (categoryColors[ev.category]?.bg ?? "#888") }} />
                <div style={{ textAlign: "center", minWidth: 52, paddingLeft: 4, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                  <div className="pz-num" style={{ fontSize: showtimes[0] ? 13 : 10, fontWeight: 700, color: "var(--ink-3)" }}>
                    {showtimes[0] ?? "cały dzień"}
                  </div>
                  {showtimes.length > 1 && (
                    <div className="pz-mono" style={{ fontSize: 9.5, color: "var(--ink-4)", marginTop: 3 }}>
                      +{showtimes.length - 1}
                    </div>
                  )}
                </div>
                <div style={{ width: 2, flexShrink: 0, alignSelf: "stretch", borderRadius: 99, background: "var(--line)" }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="pz-pill" style={{ fontSize: 10 }}>{ev.category}</span>
                    <HeatMeter score={ev.score} />
                  </div>
                  <p className="pz-display" style={{ fontSize: 17, fontWeight: 400, lineHeight: 1.05, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {ev.title}
                  </p>
                  <p style={{ fontSize: 12, marginTop: 2, color: "var(--ink-3)" }}>
                    {ev.placeName} · {districts.find(d => d.value === ev.district)?.label ?? "Poznań"}
                    {startOfDay(new Date(ev.endDate ?? ev.startDate)).getTime() > startOfDay(new Date(ev.startDate)).getTime() && (
                      <span style={{ color: "var(--ink-4)" }}> · do {format(new Date(ev.endDate), "d MMM", { locale: pl })}</span>
                    )}
                  </p>
                </div>
              </Link>
              );
            })}
        </div>
      )}
      </div>
    </div>
  );
}
