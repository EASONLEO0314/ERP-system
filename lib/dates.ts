import {
  addDays,
  endOfDay,
  endOfWeek,
  format,
  parseISO,
  startOfDay,
  startOfWeek,
} from "date-fns";

export const DATE_FORMAT = "yyyy-MM-dd";

export function formatDate(date: Date | string): string {
  const value = typeof date === "string" ? parseISO(date) : date;
  return format(value, DATE_FORMAT);
}

export function parseDateString(value: string): Date {
  return startOfDay(parseISO(value));
}

export function toDateOnly(date: Date): Date {
  return startOfDay(date);
}

export function getDayRange(date: Date | string) {
  const value = typeof date === "string" ? parseDateString(date) : toDateOnly(date);
  return {
    start: startOfDay(value),
    end: endOfDay(value),
  };
}

export function getWeekRange(reference = new Date()) {
  return {
    start: startOfWeek(reference, { weekStartsOn: 1 }),
    end: endOfWeek(reference, { weekStartsOn: 1 }),
  };
}

export function getWeekStartForDate(date: Date | string): Date {
  const value = typeof date === "string" ? parseDateString(date) : toDateOnly(date);
  return startOfWeek(value, { weekStartsOn: 1 });
}

export function formatWeekStart(date: Date | string): string {
  return formatDate(getWeekStartForDate(date));
}

export function getMonthKey(reference = new Date()): string {
  const value = typeof reference === "string" ? parseDateString(reference) : reference;
  return format(value, "yyyy-MM");
}

export function eachDayInRange(start: Date, end: Date): Date[] {
  const days: Date[] = [];
  let current = startOfDay(start);
  const last = startOfDay(end);

  while (current <= last) {
    days.push(current);
    current = addDays(current, 1);
  }

  return days;
}

export function isWorkday(date: Date, workdays: readonly number[]): boolean {
  return workdays.includes(date.getDay());
}
