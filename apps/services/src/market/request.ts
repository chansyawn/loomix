import { serverIds, type GameServer } from "@loomix/schema/game-servers";
import {
  marketPrefix,
  marketCategories,
  limitScopeHeader,
  type LimitScope,
  type MarketCategory,
  type MarketProblem,
} from "@loomix/schema/market";
type Selection = {
  server: GameServer;
  category: MarketCategory;
  itemId: number;
  version: string;
};
export type OfferQuery = Selection & { kind: "offers"; onlyWithCode: boolean };
export type RefreshQuery = Selection & { kind: "refresh"; automatic: boolean };
export type RefreshLimit = {
  reason: "item" | "platform" | "backoff" | "queue_full" | "queue_timeout";
  retryAt: number;
};
export type RefreshResult =
  | "disabled"
  | "unavailable"
  | "refresh_required"
  | RefreshLimit
  | undefined;
export type MarketQuery =
  | OfferQuery
  | RefreshQuery
  | { kind: "crops"; server: GameServer }
  | { kind: "shop"; server: GameServer };

export function json(value: unknown, status = 200, ttl = 0) {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control":
        ttl > 0 ? `public, max-age=0, s-maxage=${ttl}, must-revalidate` : "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
const errors = {
  invalid_request: 400,
  disabled: 403,
  not_found: 404,
  refresh_required: 409,
  unavailable: 503,
};
export function problem(code: Exclude<MarketProblem, "rate_limited">) {
  return json({ code }, errors[code]);
}

export function rateLimited(scope: LimitScope, retryAt: number) {
  const response = json({ code: "rate_limited" }, 429);
  response.headers.set(limitScopeHeader, scope);
  response.headers.set(
    "Retry-After",
    String(Math.max(1, Math.ceil((retryAt - Date.now()) / 1000))),
  );
  return response;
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
  const itemId = positive(third);
  if (!category || !itemId || (last !== "offers" && last !== "refresh"))
    return problem("not_found");
  const refresh = last === "refresh";
  const option = refresh ? "automatic" : "onlyWithCode";
  const version = params.get("version");
  const flag = params.get(option) ?? "false";
  if (
    req.method !== (refresh ? "POST" : "GET") ||
    (req.body && req.headers.get("content-length") !== "0") ||
    [...params.keys()].some(
      (key) => (key !== "version" && key !== option) || params.getAll(key).length > 1,
    ) ||
    !version ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(version) ||
    (flag !== "true" && flag !== "false")
  )
    return problem("invalid_request");
  const base = { server, category, itemId, version };
  return refresh
    ? { ...base, kind: "refresh", automatic: flag === "true" }
    : { ...base, kind: "offers", onlyWithCode: flag === "true" };
}
