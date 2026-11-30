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
