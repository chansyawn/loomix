import { Temporal } from "temporal-polyfill";
import { serverOffset, type GameServer } from "@loomix/schema/game-servers";
import { serverZone } from "@/features/game-server/servers";

const refreshHour = 6;
export const dailyRefreshTime = formatTime(refreshHour, 0);

function formatTime(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function serverClock(server: GameServer, time: number) {
  const offset = serverOffset(server);
  const now = Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(offset);
  const today = now.toPlainDate();
  const localTime = formatTime(now.hour, now.minute);
  const minutes = (refreshHour - now.hour) * 60 - now.minute;
  return {
    today,
    time: localTime,
    dateTime: `${today.toString()}T${localTime}${offset}`,
    zone: serverZone(server),
    minutesUntilRefresh: minutes > 0 ? minutes : minutes + 24 * 60,
  };
}
