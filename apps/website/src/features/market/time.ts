import { hasMarketData, type MarketBoard, type ShopBoard } from "@loomix/schema/market";
import { gameServers, type GameServer } from "@/features/game-server/servers";
import { minutesLabel } from "@/features/localization/duration";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

const minute = 60_000;
const day = 24 * 60 * minute;

export function hasSharedShopStatus(furniture: ShopBoard, clothing: ShopBoard) {
  if (furniture.status !== clothing.status) return false;
  if (!hasMarketData(furniture)) return true;
  return (
    hasMarketData(clothing) &&
    furniture.canRefresh === clothing.canRefresh &&
    furniture.updatedAt.slice(0, 16) === clothing.updatedAt.slice(0, 16) &&
    furniture.endsAt === clothing.endsAt
  );
}

export function marketWarning(board: MarketBoard) {
  if (!hasMarketData(board))
    return board.status === "unsupported"
      ? m.market_unsupported()
      : board.status === "pending"
        ? m.market_pending()
        : m.market_query_unavailable();
  if (!board.canRefresh) return m.market_refresh_unavailable();
  if (board.status === "delayed") return m.market_update_delayed();
}

// 服务器使用固定偏移，本地偏移分别按截止时刻和当前时刻计算，以覆盖夏令时切换。
function dayTime(time: number, now: number) {
  const days = Math.floor(time / day) - Math.floor(now / day);
  const label = new Date(time).toLocaleTimeString(getLocale(), {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  if (days === 0) return m.market_today_time({ time: label });
  if (days === 1) return m.market_tomorrow_time({ time: label });
  return new Date(time).toLocaleString(getLocale(), {
    timeZone: "UTC",
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  });
}

export function marketTimes(
  server: GameServer,
  end: number,
  now: number,
  offsetAt = (at: number) => -new Date(at).getTimezoneOffset(),
) {
  const offset = gameServers[server].utcOffset * 60;
  const localOffset = offsetAt(end);
  const currentOffset = offsetAt(now);
  const serverTime = dayTime(end + offset * minute, now + offset * minute);
  const localTime =
    localOffset === offset && currentOffset === offset
      ? undefined
      : dayTime(end + localOffset * minute, now + currentOffset * minute);
  return { serverTime, localTime };
}

export function updateLabel(updatedAt: number, now: number) {
  const minutes = Math.floor((now - updatedAt) / minute);
  return minutes > 0
    ? m.market_updated_ago({ duration: minutesLabel(minutes) })
    : m.market_just_updated();
}

export function marketCountdown(kind: "crops" | "shop", end: number, now: number) {
  if (!(end > now)) return;
  const duration = minutesLabel(Math.ceil((end - now) / minute));
  return kind === "crops" ? m.market_price_in({ duration }) : m.market_stock_in({ duration });
}
