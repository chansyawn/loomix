import { Temporal } from "temporal-polyfill";
import { eventStart, type SiteEvent } from "./model";

const beijingOffset = "+08:00";

export function beijingDay(time: number | Date) {
  return Temporal.Instant.fromEpochMilliseconds(Number(time))
    .toZonedDateTimeISO(beijingOffset)
    .toPlainDate();
}

export function beijingDayStart(date: Temporal.PlainDate): number {
  return date.toZonedDateTime(beijingOffset).epochMilliseconds;
}

const dateTime = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  dateStyle: "short",
  timeStyle: "short",
  hourCycle: "h23",
});

export function eventTime(event: SiteEvent) {
  const start = eventStart(event);
  return event.kind === "point"
    ? dateTime.format(start)
    : dateTime.formatRange(start, Date.parse(event.endsAt));
}
