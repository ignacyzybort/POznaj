import { getEvents } from "@/lib/events-server";
import PlanClient from "./plan-client";

export const dynamic = "force-dynamic";

export default async function PlanPage() {
  // /plan is the city calendar: every upcoming event, grouped by day.
  // Saved events live on /lista — keep the two pages distinct.
  const events = await getEvents({ limit: 200 });
  return <PlanClient events={events} />;
}
