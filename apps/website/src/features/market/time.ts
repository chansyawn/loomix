import { hasMarketData, type MarketBoard, type ShopBoard } from "@loomix/schema/market";
import { gameServers, type GameServer } from "@/features/game-server/servers";
import { minutesLabel } from "@/features/localization/duration";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

export function hasSharedShopStatus(furniture: ShopBoard, clothing: ShopBoard) {
  if (furniture.status !== clothing.status) return false;
  if (furniture.status === "unavailable") return true;
  return (
    hasMarketData(furniture) &&
    hasMarketData(clothing) &&
    furniture.canRefresh === clothing.canRefresh &&
    furniture.updatedAt.slice(0, 16) === clothing.updatedAt.slice(0, 16) &&
    furniture.endsAt === clothing.endsAt
  );
}

export function marketWarning(board: MarketBoard) {
  if (board.status === "unavailable") return m.market_pending();
  if (!hasMarketData(board)) return;
  if (!board.canRefresh) return m.market_refresh_unavailable();
  if (board.status === "delayed") return m.market_update_delayed();
}

// 长表中的每一行都要格式化相对时间和服务器时刻，按界面语言复用格式化器。
const formatters = new Map<
  string,
  { time: Intl.DateTimeFormat; relative: Intl.RelativeTimeFormat }
>();

function formats() {
  const locale = getLocale();
  let value = formatters.get(locale);
  if (!value) {
    value = {
      time: new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
      relative: new Intl.RelativeTimeFormat(locale, { style: "short", numeric: "always" }),
    };
    formatters.set(locale, value);
  }
  return value;
}

function serverTime(server: GameServer, time: number) {
  return time + gameServers[server].utcOffset * 3_600_000;
}

export function marketTime(server: GameServer, time: number, now: number) {
  const local = serverTime(server, time);
  const days = Math.floor(local / day) - Math.floor(serverTime(server, now) / day);
  const label = formats().time.format(local);
  if (days === 0) return label;
  if (days === -1) return m.market_yesterday_time({ time: label });
  if (days === 1) return m.market_tomorrow_time({ time: label });
  return new Date(local).toLocaleString(getLocale(), {
    timeZone: "UTC",
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  });
}

export function lastSeenLabel(seen: number, now: number) {
  const minutes = Math.floor((now - seen) / minute);
  if (minutes < 1) return m.market_just_now();
  if (minutes < 60) return formats().relative.format(-minutes, "minute");
  return formats().relative.format(-Math.floor(minutes / 60), "hour");
}

// 不同时间采到的报价分别在满一分钟或一小时时变更。区服均为整小时偏移，
// 整点也要重算日期提示，以免跨过服务器午夜后仍把昨日当作今天。
export function offerClock(times: Iterable<number>, now: number) {
  let current = now - (now % hour);
  let next = current + hour;
  for (const seen of times) {
    if (!Number.isFinite(seen)) continue;
    if (seen > now) {
      next = Math.min(next, seen + minute);
      continue;
    }
    const age = now - seen;
    const period = age < hour ? minute : hour;
    const tick = now - (age % period);
    current = Math.max(current, tick);
    next = Math.min(next, tick + period);
  }
  return { current, next };
}

export function updateLabel(updatedAt: number, now: number) {
  const minutes = Math.floor((now - updatedAt) / minute);
  return minutes > 0
    ? m.market_updated_ago({ duration: minutesLabel(minutes) })
    : m.market_just_updated();
}

export function marketCountdown(
  server: GameServer,
  kind: "crops" | "shop",
  end: number,
  now: number,
) {
  if (!(end > now)) return;
  const duration = minutesLabel(Math.ceil((end - now) / minute));
  const time = marketTime(server, end, now);
  return m.with_detail({
    label: kind === "crops" ? m.market_price_at({ time }) : m.market_shop_at({ time }),
    detail: m.market_in({ duration }),
  });
}
