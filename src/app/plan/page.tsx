import type { Metadata } from "next";
import { getEvents } from "@/lib/events-server";
import PlanClient from "./plan-client";

export const metadata: Metadata = {
  title: "Kalendarz wydarzeń",
  description:
    "Wszystkie wydarzenia w Poznaniu na najbliższe dwa tygodnie — koncerty, wystawy, teatr, kino i warsztaty. Filtruj po kategorii i dniu.",
  alternates: { canonical: "/plan" },
};

export const dynamic = "force-dynamic";

export default async function PlanPage() {
  // /plan is the city calendar: every upcoming event, grouped by day.
  // Saved events live on /lista — keep the two pages distinct.
  // The 14-day view needs every event that starts in the window (plus ongoing
  // exhibitions), so keep headroom above today's ~216 instead of silently
  // dropping the tail of the catalogue at 200.
  const events = await getEvents({ limit: 500 });
  return <PlanClient events={events} />;
}
