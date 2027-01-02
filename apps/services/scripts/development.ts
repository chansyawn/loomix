import { marketCookieKey } from "../src/market/account.ts";

export async function developmentMarket(env: Readonly<Record<string, string | undefined>>) {
  const { LOOMIX_DEV_MARKET: mode, MARKET_COOKIE_KEY } = env;
  if (mode === "demo") return { mode } as const;
  if (mode !== "live") throw new Error("请在根目录 .env 中设置 LOOMIX_DEV_MARKET=demo 或 live");
  if (!MARKET_COOKIE_KEY) throw new Error("请在根目录 .env 中设置本地专用的 MARKET_COOKIE_KEY");
  await marketCookieKey({ MARKET_MODE: mode, MARKET_COOKIE_KEY });
  return { mode, key: MARKET_COOKIE_KEY } as const;
}
