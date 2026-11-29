import { useSyncExternalStore } from "react";
import { siteEvents } from "../events/events";
import { eventStart, type SiteEvent } from "../events/model";
import { beijingDay, timeZone } from "../events/time";

export function clockWindow(now: number, events: readonly SiteEvent[]) {
  const today = beijingDay(now);
  let current = today.toZonedDateTime(timeZone).epochMilliseconds;
  let next = today.add({ days: 1 }).toZonedDateTime(timeZone).epochMilliseconds;
  for (const event of events) {
    const boundaries =
      event.kind === "point" ? [eventStart(event)] : [eventStart(event), Date.parse(event.endsAt)];
    for (const boundary of boundaries) {
      if (boundary <= now) current = Math.max(current, boundary);
      else next = Math.min(next, boundary);
    }
  }
  return { current, next };
}

function subscribe(update: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    clearTimeout(timer);
    const now = Date.now();
    timer = setTimeout(refresh, clockWindow(now, siteEvents).next - now);
  }
  function refresh() {
    schedule();
    update();
  }
  schedule();
  document.addEventListener("visibilitychange", refresh);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
}

const getSnapshot = () => clockWindow(Date.now(), siteEvents).current;
const serverSnapshot = () => null;

export function useCalendarClock() {
  return useSyncExternalStore(subscribe, getSnapshot, serverSnapshot);
}
