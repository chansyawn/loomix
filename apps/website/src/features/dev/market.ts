export type MarketDebugMode = "paused" | "expired";

export function marketDebug(value: unknown): MarketDebugMode | undefined {
  return value === "paused" || value === "expired" ? value : undefined;
}

export const marketDebugHeader = "X-Loomix-Market-Debug";

export function fetchDebugMarket(url: string, init: RequestInit) {
  const mode = marketDebug(new URLSearchParams(location.search).get("marketDebug"));
  if (!mode) return fetch(url, init);
  const headers = new Headers(init.headers);
  headers.set(marketDebugHeader, mode);
  return fetch(url, { ...init, headers, cache: "no-store" });
}
