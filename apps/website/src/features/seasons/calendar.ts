import { useSyncExternalStore } from "react";
import type { SeasonPeriod } from "@loomix/schema/seasons";
import { gameServers, type GameServer } from "@/features/game-server/servers";
import { useGameServer } from "@/features/game-server/use-game-server";
import type { Season } from "./data";
import type { SeasonTagged } from "./relations";

type SeasonDates = Pick<SeasonPeriod, "server" | "startsAt" | "endsAt">;

export function seasonOnServer(season: Season, server: GameServer) {
  const period = season.calendar?.periods.find((entry) => entry.server === server);
  const announcements = period && season.calendar?.[gameServers[server].region];
  return { ...season, server, period, announcements };
}

export type ServerSeason = ReturnType<typeof seasonOnServer>;

// 公告的截止时间精确到秒，最后一秒仍在活动期内。
function closesAt(calendar: SeasonDates) {
  return Date.parse(calendar.endsAt) + 1000;
}

export function seasonStatus(calendar: SeasonDates, now: number) {
  if (now < Date.parse(calendar.startsAt)) return "upcoming";
  return now < closesAt(calendar) ? "active" : "ended";
}

export function seasonsByDate(seasons: readonly ServerSeason[]) {
  const start = ({ period }: ServerSeason) => (period ? Date.parse(period.startsAt) : -Infinity);
  return [...seasons].sort((a, b) => start(b) - start(a) || b.id - a.id);
}

export function selectSeason(seasons: readonly ServerSeason[], id: number | null, now: number) {
  const requested = seasons.find((season) => season.id === id);
  if (requested) return requested;
  const ordered = seasonsByDate(seasons);
  let previous: ServerSeason | undefined;
  let upcoming: ServerSeason | undefined;
  for (const season of ordered) {
    const { period } = season;
    if (!period) continue;
    const status = seasonStatus(period, now);
    if (status === "active") return season;
    if (status === "upcoming") upcoming = season;
    else if (!previous?.period || closesAt(period) > closesAt(previous.period)) previous = season;
  }
  return previous ?? upcoming ?? ordered[0];
}

export function regionPeriods(server: GameServer, index = __SEASON_NAVIGATION__) {
  return Object.entries(index).map(([id, { periods }]) => ({
    id: Number(id),
    period: periods.find((entry) => entry.server === server),
  }));
}

export function endedSeasons(seasons: ReturnType<typeof regionPeriods>, now: number) {
  return new Set(
    seasons.flatMap(({ id, period }) =>
      period && seasonStatus(period, now) === "ended" ? [id] : [],
    ),
  );
}

export function useEndedSeasons(initialTime: number) {
  const seasons = regionPeriods(useGameServer());
  const now = useSeasonTime(seasons, initialTime);
  return endedSeasons(seasons, now);
}

export function regionSeasonEnded({ themeSeasons }: SeasonTagged, ended: ReadonlySet<number>) {
  return !!themeSeasons?.length && themeSeasons.every(({ id }) => ended.has(id));
}

export function useSeasonTime(
  seasons: readonly { period: SeasonDates | undefined }[],
  initialTime: number,
) {
  const boundaries = seasons
    .flatMap(({ period }) => (period ? [Date.parse(period.startsAt), closesAt(period)] : []))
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
