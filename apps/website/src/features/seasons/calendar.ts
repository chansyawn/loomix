import { useSyncExternalStore } from "react";
import type { SeasonCalendar } from "@loomix/schema/seasons";
import type { Season } from "./data";
import type { SeasonTagged } from "./relations";

type SeasonDates = Pick<SeasonCalendar, "startsAt" | "endsAt">;

// 公告的截止时间精确到秒，最后一秒仍在活动期内。
function closesAt(calendar: SeasonDates) {
  return Date.parse(calendar.endsAt) + 1000;
}

export function seasonStatus(calendar: SeasonDates, now: number) {
  if (now < Date.parse(calendar.startsAt)) return "upcoming";
  return now < closesAt(calendar) ? "active" : "ended";
}

export function seasonsByDate(seasons: readonly Season[]) {
  const start = ({ calendar }: Season) => (calendar ? Date.parse(calendar.startsAt) : -Infinity);
  return [...seasons].sort((a, b) => start(b) - start(a) || b.id - a.id);
}

export function selectSeason(seasons: readonly Season[], id: number | null, now: number) {
  const requested = seasons.find((season) => season.id === id);
  if (requested) return requested;
  const ordered = seasonsByDate(seasons);
  let previous: Season | undefined;
  let upcoming: Season | undefined;
  for (const season of ordered) {
    const { calendar } = season;
    if (!calendar) continue;
    const status = seasonStatus(calendar, now);
    if (status === "active") return season;
    if (status === "upcoming") upcoming = season;
    else if (!previous?.calendar || closesAt(calendar) > closesAt(previous.calendar))
      previous = season;
  }
  return previous ?? upcoming ?? ordered[0];
}

const indexedSeasons = Object.values(__SEASON_NAVIGATION__);

export function useRegionSeasonTime(initialTime: number) {
  return useSeasonTime(indexedSeasons, initialTime);
}

export function regionSeasonEnded(
  { themeSeasons }: SeasonTagged,
  now: number,
  index = __SEASON_NAVIGATION__,
) {
  return (
    !!themeSeasons?.length &&
    themeSeasons.every(({ id }) => {
      const calendar = index[id]?.calendar;
      return calendar && seasonStatus(calendar, now) === "ended";
    })
  );
}

export function useSeasonTime(
  seasons: readonly { calendar: SeasonDates | null }[],
  initialTime: number,
) {
  const boundaries = seasons
    .flatMap(({ calendar }) =>
      calendar ? [Date.parse(calendar.startsAt), closesAt(calendar)] : [],
    )
    .sort((a, b) => a - b);
  // 在开始和结束时刷新，后台休眠的页面在恢复可见时校准。
  function subscribe(update: () => void) {
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      const now = Date.now();
      const next = boundaries.find((time) => time > now);
      if (next !== undefined)
        timer = window.setTimeout(refresh, Math.min(next - now, 2_147_483_647));
    }
    function refresh() {
      schedule();
      update();
    }
    schedule();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }
  // 同一对边界之间的时间对应相同的选季结果和状态，快照保持稳定。
  const snapshot = (time: number) =>
    boundaries.reduce((latest, boundary) => (boundary <= time ? boundary : latest), -Infinity);
  return useSyncExternalStore(
    subscribe,
    () => snapshot(Date.now()),
    () => snapshot(initialTime),
  );
}
