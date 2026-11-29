import type { EventInput } from "@fullcalendar/react";
import { Temporal } from "temporal-polyfill";
import { eventStart, type SiteEvent } from "../events/model";
import { beijingDay, clockTime, eventTime } from "../events/time";
import type { Birthday } from "./birthdays";

export interface DayRange {
  start: string;
  end: string;
}

export interface CalendarEntry extends DayRange {
  display: EventInput & { id: string; title: string };
  title: string;
  time: string;
  order: number;
  description?: string;
  neighbor?: Birthday;
}

function fromEvent(event: SiteEvent): CalendarEntry {
  const order = eventStart(event);
  const start = beijingDay(order).toString();
  const lastDay =
    event.kind === "point" ? beijingDay(order) : beijingDay(Date.parse(event.endsAt) - 1);
  const end = lastDay.add({ days: 1 }).toString();
  const id = `event:${event.id}`;
  const display =
    event.kind === "point"
      ? { id, title: `${event.title} ${clockTime.format(order)}`, start, end, allDay: true }
      : { id, title: event.title, start: event.startsAt, end: event.endsAt, allDay: false };
  return {
    display,
    title: event.title,
    time: eventTime(event),
    description: event.description,
    order,
    start,
    end,
  };
}

export function calendarEntries(
  events: readonly SiteEvent[],
  birthdays: readonly Birthday[],
  range: DayRange,
): CalendarEntry[] {
  const entries = events
    .map(fromEvent)
    .filter((entry) => entry.start < range.end && entry.end > range.start);
  for (
    let date = Temporal.PlainDate.from(range.start);
    date.toString() < range.end;
    date = date.add({ days: 1 })
  ) {
    for (const birthday of birthdays) {
      if (date.month !== birthday.month || date.day !== birthday.day) continue;
      const start = date.toString();
      const end = date.add({ days: 1 }).toString();
      const title = `${birthday.name}的生日`;
      entries.push({
        start,
        end,
        title,
        time: "全天",
        neighbor: birthday,
        order: -Infinity,
        display: {
          id: `birthday:${birthday.id}:${date.year}`,
          title,
          start,
          end,
          allDay: true,
          color: "var(--calendar-birthday)",
          contrastColor: "var(--calendar-birthday-foreground)",
        },
      });
    }
  }
  return entries;
}

export function dayEntries(entries: readonly CalendarEntry[], date: string) {
  return entries
    .filter((entry) => entry.start <= date && date < entry.end)
    .sort(
      (left, right) => left.order - right.order || left.display.id.localeCompare(right.display.id),
    );
}
