import { formatDate, getWeekRange } from "@/lib/dates";

export function getWeekScopeKey(reference = new Date()) {
  const { start, end } = getWeekRange(reference);
  return `${formatDate(start)}_${formatDate(end)}`;
}
