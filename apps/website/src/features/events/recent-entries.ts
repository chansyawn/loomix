import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { Temporal } from "temporal-polyfill";
import type { Birthday } from "./birthdays";
import { eventStart, type SiteEvent } from "./model";
import { beijingDay, beijingDayStart, eventTime } from "./time";

interface ActivityEntry {
  id: string;
  title: string;
  time: string;
  startsAt: number;
  endsAt: number;
  status?: "已结束" | "即将开始" | "进行中";
  description?: string;
  neighbor?: Birthday;
}

function birthdayEntry(
  birthday: Birthday,
  earliestDate: Temporal.PlainDate,
): ActivityEntry | undefined {
  const { month, day } = birthday;
  const firstDate = earliestDate.subtract({ days: 1 });
  const leapYearDate = Temporal.PlainDate.from({ year: 2000, month, day });
  if (leapYearDate.day !== day) return;

  for (let year = firstDate.year; ; year += 1) {
    const date = leapYearDate.with({ year });
    if (date.day !== day || Temporal.PlainDate.compare(date, firstDate) < 0) continue;
    const startsAt = beijingDayStart(date);
    const endsAt = beijingDayStart(date.add({ days: 1 }));
    return {
      id: `birthday:${birthday.id}:${year}`,
      title: m.birthday_title({ name: birthday.name }),
      time: `${date.toLocaleString(getLocale(), { dateStyle: "short" })} ${m.all_day()}`,
      startsAt,
      endsAt,
      neighbor: birthday,
    };
  }
}

const byStart = (left: ActivityEntry, right: ActivityEntry) =>
  left.startsAt - right.startsAt || left.id.localeCompare(right.id);

export function recentEntries(
  events: readonly SiteEvent[],
  birthdays: readonly Birthday[],
  now: number,
): ActivityEntry[] {
  const today = beijingDay(now);
  const earliestDate = today.subtract({ days: 3 });
  const earliest = beijingDayStart(earliestDate);
  const upcomingEnd = beijingDayStart(today.add({ days: 8 }));
  const entries = events.map((event): ActivityEntry => {
    const startsAt = eventStart(event);
    return {
      id: `event:${event.id}`,
      title: event.id === "open-beta" ? m.event_open_beta() : event.title,
      time: eventTime(event),
      startsAt,
      endsAt: event.kind === "interval" ? Date.parse(event.endsAt) : startsAt,
      description: event.description,
    };
  });
  for (const birthday of birthdays) {
    const entry = birthdayEntry(birthday, earliestDate);
    if (entry) entries.push(entry);
  }

  const ongoing = entries
    .filter((entry) => entry.startsAt <= now && entry.endsAt > now)
    .sort(byStart);
  const upcoming = entries.filter((entry) => entry.startsAt > now).sort(byStart);
  const soon = upcoming.filter((entry) => entry.startsAt < upcomingEnd);
  const ended = entries
    .filter((entry) => entry.endsAt <= now && entry.endsAt >= earliest)
    .sort((left, right) => right.endsAt - left.endsAt || byStart(left, right));
  const recent = [
    ...ongoing.map((entry) => ({ ...entry, status: "进行中" as const })),
    ...soon.map((entry) => ({ ...entry, status: "即将开始" as const })),
    ...ended.map((entry) => ({ ...entry, status: "已结束" as const })),
  ];
  return [...recent, ...upcoming.slice(soon.length, soon.length + Math.max(0, 3 - recent.length))];
}
