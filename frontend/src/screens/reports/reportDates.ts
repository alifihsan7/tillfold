const dayFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const weekdayFormat = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

const asDate = (value: string) => new Date(`${value}T00:00:00Z`);

export const dayNumber = (value: string) => asDate(value).getUTCDate();

export function dayLabel(value: string, withWeekday = false): string {
  return (withWeekday ? weekdayFormat : dayFormat).format(asDate(value));
}

export function spanLabel(start: string, end: string): string {
  if (start === end) return dayLabel(start);
  const month = dayLabel(end).split(" ").slice(1).join(" ");
  return asDate(start).getUTCMonth() === asDate(end).getUTCMonth()
    ? `${dayNumber(start)}–${dayNumber(end)} ${month}` : `${dayLabel(start)} – ${dayLabel(end)}`;
}

export function spanTick(start: string, end: string): string {
  return start === end ? String(dayNumber(start)) : `${dayNumber(start)}–${dayNumber(end)}`;
}
