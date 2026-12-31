import {
  marketPrefix,
  marketInterval,
  type MarketBoard,
  type CropQuotes,
  type ItemOffers,
  type MarketOffer,
} from "@loomix/schema/market";

type Timing = Pick<MarketBoard, "status" | "asOf" | "validUntil" | "contactUntil">;

export function boardTiming(boards: Timing[], now: number, justExpired: boolean) {
  let expires = Infinity;
  let refreshAt = now + 60_000;
  for (const board of boards) {
    for (const value of [board.contactUntil, board.validUntil])
      if (value) expires = Math.min(expires, Date.parse(value));
    if (board.status === "fresh" && board.asOf)
      expires = Math.min(expires, Date.parse(board.asOf) + marketInterval);
    // 上轮到期与下一轮写入之间可能有几秒空档，只在跨过边界时提前复查一次。
    if (justExpired && (board.status === "delayed" || board.status === "unavailable"))
      refreshAt = now + 8000;
  }
  if (!(expires > now)) throw new Error("行情已过期");
  return { expires, refreshAt: Math.min(expires, refreshAt) };
}

export function validOfferPage(
  path: string,
  data: ItemOffers | CropQuotes,
  deadline: string,
  now: number,
) {
  const { pathname, searchParams } = new URL(path, "https://market.internal");
  const suffix =
    "category" in data ? data.category + "/" + data.itemId + "/offers" : "crops/offers";
  return (
    pathname === marketPrefix + data.server + "/" + suffix &&
    data.version === searchParams.get("version") &&
    data.page === Number(searchParams.get("page") ?? 1) &&
    data.contactUntil === deadline &&
    Date.parse(deadline) > now
  );
}
export function codeDeadline({ visitCodeExpiresAt }: MarketOffer, deadline: string) {
  return visitCodeExpiresAt && Date.parse(visitCodeExpiresAt) < Date.parse(deadline)
    ? visitCodeExpiresAt
    : deadline;
}
export function retryTime(response: Response, now: number) {
  const value = response.headers.get("Retry-After") ?? "";
  const retry = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
  return Number.isFinite(retry) && retry > now ? retry : now + 60_000;
}
