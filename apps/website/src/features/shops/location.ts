import type { ShopId } from "@loomix/schema/catalog";
import { shopSlugs } from "@loomix/schema/website-resources";
import type { PurchaseQuote } from "./quotes";

export const shopsPath = "/shops";
export const shopDetailPath = "/shops/$shopSlug";
export const defaultShopId = "glennsGoods";

export const shopOrder = Object.keys(shopSlugs) as ShopId[];

export function shopIdFromSlug(slug: string) {
  return shopOrder.find((id) => shopSlugs[id] === slug);
}

export function shopIdFromPath(pathname: string) {
  const match = /^\/shops\/([^/]+)\/?$/.exec(pathname);
  return match ? shopIdFromSlug(match[1]!) : undefined;
}

export function shopLocation(id: ShopId, query?: string) {
  return {
    to: shopDetailPath,
    params: { shopSlug: shopSlugs[id] },
    search: query === undefined ? {} : { q: query },
  };
}

export function purchaseShopLocation(id: ShopId, name: string, prices: readonly PurchaseQuote[]) {
  const location = shopLocation(id, name);
  if (id !== "glennsGoods") return location;
  const kind = prices[0]?.sources[0]?.kind;
  const unique =
    kind &&
    prices.every(
      ({ sources }) => sources.length > 0 && sources.every((source) => source.kind === kind),
    );
  return { ...location, search: { q: name, quote: unique ? kind : ("purchase" as const) } };
}

export type ShopPath = `/shops/${(typeof shopSlugs)[ShopId]}`;

export function shopCanonicalPath(id: ShopId): ShopPath {
  return `/shops/${shopSlugs[id]}`;
}
