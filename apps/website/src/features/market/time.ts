import type { ShopBoard } from "@loomix/schema/market";
import { gameServers, type GameServer } from "@/features/game-server/servers";
import { minutesLabel } from "@/features/localization/duration";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

const minute = 60_000;
const day = 24 * 60 * minute;

type ShopTiming = Pick<ShopBoard, "asOf" | "refreshEndAt" | "status">;

export function hasSharedShopTime(furniture: ShopTiming, clothing: ShopTiming) {
  return (
    !!furniture.asOf &&
    furniture.status === clothing.status &&
    furniture.asOf.slice(0, 16) === clothing.asOf?.slice(0, 16) &&
    furniture.refreshEndAt === clothing.refreshEndAt
  );
}

function serverTime(server: GameServer, time: number) {
  return time + gameServers[server].utcOffset * 3_600_000;
}

export function marketTime(server: GameServer, time: number) {
  return new Date(serverTime(server, time)).toLocaleTimeString(getLocale(), {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export function updateLabel(asOf: number, now: number) {
  const minutes = Math.floor((now - asOf) / minute);
  return minutes > 0
    ? m.market_updated_ago({ duration: minutesLabel(minutes) })
    : m.market_just_updated();
}

export function changeTime(server: GameServer, end: number, now: number) {
  const local = serverTime(server, end);
  const days = Math.floor(local / day) - Math.floor(serverTime(server, now) / day);
  const time = marketTime(server, end);
  if (days === 0) return time;
  if (days === 1) return m.market_tomorrow_time({ time });
  return new Date(local).toLocaleString(getLocale(), {
    timeZone: "UTC",
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  });
}

export function marketCountdown(
  server: GameServer,
  kind: "crops" | "shop",
  end: number,
  now: number,
) {
  if (!(end > now)) return;
  const duration = minutesLabel(Math.ceil((end - now) / minute));
  const time = changeTime(server, end, now);
  return kind === "crops"
    ? { label: m.market_price_in({ duration }), exact: m.market_price_at({ time }) }
    : { label: m.market_shop_in({ duration }), exact: m.market_shop_at({ time }) };
}
