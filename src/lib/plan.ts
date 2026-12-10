import { startOfDay } from "date-fns";
import type { PlanEvent } from "@/lib/data";

/**
 * A day shows every event happening that day. Multi-day exhibitions,
 * festivals and runs stay visible from startDate to endDate, not only on
 * their first day.
 */
export function happensOn(
  event: Pick<PlanEvent, "startDate" | "endDate">,
  day: Date
): boolean {
  const start = startOfDay(new Date(event.startDate));
  const end = startOfDay(new Date(event.endDate || event.startDate));
  const d = startOfDay(day);
  return start.getTime() <= d.getTime() && d.getTime() <= end.getTime();
}
