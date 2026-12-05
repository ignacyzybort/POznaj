import type { Metadata } from "next";
import { getPlanEvents } from "@/lib/events-server";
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
  // The 14-day view needs every event that happens in the window (including
  // ongoing exhibitions). getPlanEvents selects only the fields the calendar
  // renders and stops at the horizon, so the payload stays small.
  const events = await getPlanEvents();
  return <PlanClient events={events} />;
}
