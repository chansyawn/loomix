import { Temporal } from "temporal-polyfill";
import { gameServers, type GameServer } from "@/features/game-server/servers";

const refreshHour = 6;
export const dailyRefreshTime = formatTime(refreshHour, 0);

function formatTime(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function serverClock(server: GameServer, time: number) {
  const { utcOffset } = gameServers[server];
  const offset = `${utcOffset < 0 ? "-" : "+"}${formatTime(Math.abs(utcOffset), 0)}`;
  const now = Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(offset);
  const today = now.toPlainDate();
  const localTime = formatTime(now.hour, now.minute);
  const minutes = (refreshHour - now.hour) * 60 - now.minute;
  return {
    today,
    time: localTime,
    dateTime: `${today.toString()}T${localTime}${offset}`,
    zone: `UTC${utcOffset < 0 ? "" : "+"}${utcOffset}`,
    minutesUntilRefresh: minutes > 0 ? minutes : minutes + 24 * 60,
  };
}
