import type { ShopId } from "@loomix/schema/catalog";
import { shopSlugs } from "@loomix/schema/website-resources";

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
  } as const;
}

export type ShopPath = `/shops/${(typeof shopSlugs)[ShopId]}`;

export function shopCanonicalPath(id: ShopId): ShopPath {
  return `/shops/${shopSlugs[id]}`;
}
