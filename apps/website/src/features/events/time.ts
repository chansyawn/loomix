import { Temporal } from "temporal-polyfill";
import { eventStart, type SiteEvent } from "./model";

export const timeZone = "Asia/Shanghai";

export function beijingDay(time: number | Date) {
  return Temporal.Instant.fromEpochMilliseconds(Number(time))
    .toZonedDateTimeISO(timeZone)
    .toPlainDate();
}

const dateTime = new Intl.DateTimeFormat("zh-CN", {
  timeZone,
  dateStyle: "long",
  timeStyle: "short",
  hourCycle: "h23",
});

export const clockTime = new Intl.DateTimeFormat("zh-CN", {
  timeZone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function eventTime(event: SiteEvent) {
  const start = dateTime.format(eventStart(event));
  return event.kind === "point"
    ? start
    : `${start} 至 ${dateTime.format(Date.parse(event.endsAt))}`;
}
