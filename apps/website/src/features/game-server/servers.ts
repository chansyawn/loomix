import { gameServers, type GameServer } from "@loomix/schema/game-servers";
import type { Locale } from "@/features/localization/locales";
import { m } from "@/paraglide/messages.js";

export { gameServers, serverIds, type GameServer } from "@loomix/schema/game-servers";

export const serverNames = {
  cn: m.server_heart_of_luca,
  asia: m.server_asia,
  "tw-hk-mo": m.server_tw_hk_mo,
  europe: m.server_europe,
  america: m.server_america,
};

export function serverZone(server: GameServer) {
  const { utcOffset } = gameServers[server];
  return `UTC${utcOffset < 0 ? "" : "+"}${utcOffset}`;
}

export function serverTimeLabel(server: GameServer) {
  const name = server === "cn" ? m.server_cn() : serverNames[server]();
  return `${name} ${serverZone(server)}`;
}

// 首页首屏脚本也会使用此函数，保持它不依赖模块作用域。
export function suggestedServer(locale: Locale, timeZone?: string): GameServer {
  if (locale === "zh-Hans") return "cn";
  if (timeZone === "Asia/Taipei" || timeZone === "Asia/Hong_Kong" || timeZone === "Asia/Macau")
    return "tw-hk-mo";
  if (timeZone?.startsWith("America/") || timeZone === "Pacific/Honolulu") return "america";
  if (timeZone?.startsWith("Europe/")) return "europe";
  return "asia";
}
