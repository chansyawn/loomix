import { serverIds, type GameServer } from "@loomix/schema/game-servers";
import {
  marketPrefix,
  marketCategories,
  type MarketCategory,
  type MarketProblem,
} from "@loomix/schema/market";
type Selection = { server: GameServer; version: string; onlyWithCode: boolean };
export type OfferQuery = Selection & { page: number } & (
    | { kind: "quotes"; category: "crops"; itemId?: number; asc: boolean }
    | { kind: "offers"; category: MarketCategory; itemId: number; all?: boolean }
  );
export type RefreshQuery = Selection & {
  kind: "refresh";
  category: MarketCategory;
  itemId: number;
  ifEmpty: boolean;
};
export type MarketQuery =
  | OfferQuery
  | RefreshQuery
  | { kind: "crops"; server: GameServer }
  | { kind: "shop"; server: GameServer };

export function json(value: unknown, status = 200, ttl = 0) {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control": ttl > 0 ? `public, max-age=${ttl}, must-revalidate` : "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...(status === 429 && { "Retry-After": "60" }),
    },
  });
}
const errors = {
  invalid_request: 400,
  disabled: 403,
  not_found: 404,
  refresh_required: 409,
  rate_limited: 429,
  unavailable: 503,
};
export function problem(code: MarketProblem) {
  return json({ code }, errors[code]);
}

function positive(text: string | null) {
  if (!text || !/^\d{1,10}$/.test(text)) return;
  const n = Number(text);
  return n > 0 ? n : undefined;
}
export function marketQuery(req: Request): MarketQuery | Response {
  const { pathname, searchParams: params } = new URL(req.url);
  if (!pathname.startsWith(marketPrefix)) return problem("not_found");
  const [region, part, third, last, ...more] = pathname.slice(marketPrefix.length).split("/");
  const server = serverIds.find((s) => s === region);
  if (!server || more.length || !part) return problem("not_found");
  if (third === undefined && (part === "crops" || part === "shop")) {
    if (req.method !== "GET" || params.size) return problem("invalid_request");
    return { server, kind: part };
  }
  const category = marketCategories.find((c) => c === part);
  const quotes = category === "crops" && third === "offers" && last === undefined;
  const refresh = req.method === "POST";
  if (!category || (!quotes && last !== "offers")) return problem("not_found");
  const allowed = [
    "onlyWithCode",
    "version",
    refresh ? "ifEmpty" : "page",
    ...(quotes ? ["itemId", "priceOrder"] : refresh ? [] : ["all"]),
  ];
  if (
    (refresh ? quotes : req.method !== "GET") ||
    (req.body && req.headers.get("content-length") !== "0") ||
    [...params.keys()].some((key) => !allowed.includes(key) || params.getAll(key).length > 1)
  )
    return problem("invalid_request");
  const version = params.get("version");
  const flag = params.get("onlyWithCode") ?? "false";
  const ifEmpty = params.get("ifEmpty") ?? "false";
  const page = positive(params.get("page") ?? "1");
  if (
    !version ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(version) ||
    !["true", "false"].includes(flag) ||
    !["true", "false"].includes(ifEmpty) ||
    (params.has("all") && (params.get("all") !== "true" || params.has("page"))) ||
    !page ||
    page > 10000
  )
    return problem("invalid_request");
  const base = { server, version, onlyWithCode: flag === "true" };
  if (quotes) {
    const direction = params.get("priceOrder") ?? "desc";
    const itemId = positive(params.get("itemId"));
    if (!["asc", "desc"].includes(direction) || (params.has("itemId") && !itemId))
      return problem("invalid_request");
    return { ...base, kind: "quotes", category: "crops", itemId, page, asc: direction === "asc" };
  }
  const itemId = positive(third);
  if (!itemId) return problem("not_found");
  if (refresh) return { ...base, kind: "refresh", category, itemId, ifEmpty: ifEmpty === "true" };
  return { ...base, kind: "offers", category, itemId, page, all: params.has("all") };
}
