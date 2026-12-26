import type { Locale } from "@/features/localization/locales";

// 气象钟按固定 UTC 偏移列出各区服，欧洲和美洲也不随设备的夏令时变化。
export const gameServers = {
  cn: { region: "cn", utcOffset: 8 },
  asia: { region: "global", utcOffset: 8 },
  "tw-hk-mo": { region: "global", utcOffset: 8 },
  europe: { region: "global", utcOffset: 1 },
  america: { region: "global", utcOffset: -5 },
} as const;

export type GameServer = keyof typeof gameServers;
export const serverIds = Object.keys(gameServers) as GameServer[];

// 首页首屏脚本也会使用此函数，保持它不依赖模块作用域。
export function suggestedServer(locale: Locale, timeZone?: string): GameServer {
  if (locale === "zh-Hans") return "cn";
  if (timeZone === "Asia/Taipei" || timeZone === "Asia/Hong_Kong" || timeZone === "Asia/Macau")
    return "tw-hk-mo";
  if (timeZone?.startsWith("America/") || timeZone === "Pacific/Honolulu") return "america";
  if (timeZone?.startsWith("Europe/")) return "europe";
  return "asia";
}
