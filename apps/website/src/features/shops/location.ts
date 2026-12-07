import type { ShopId } from "@loomix/schema/catalog";

export const shopsPath = "/shops";
export const shopDetailPath = "/shops/$shopSlug";
export const defaultShopId = "glennsGoods";

export const shopSlugs = {
  glennsGoods: "glenns-goods",
  loomixMart: "loomix-mart",
  neighborWardrobe: "neighbor-wardrobe",
  galacticBazaar: "galactic-bazaar",
  giftarium: "giftarium",
} as const satisfies Record<ShopId, string>;

export const shopOrder = Object.keys(shopSlugs) as ShopId[];

export function shopIdFromSlug(slug: string) {
  return shopOrder.find((id) => shopSlugs[id] === slug);
}

export function shopIdFromPath(pathname: string) {
  const match = /^\/shops\/([^/]+)\/?$/.exec(pathname);
  return match ? shopIdFromSlug(match[1]!) : undefined;
}

export function shopLocation(id: ShopId, item?: number) {
  return {
    to: shopDetailPath,
    params: { shopSlug: shopSlugs[id] },
    search: item === undefined ? {} : { item },
  };
}

export type ShopPath = `/shops/${(typeof shopSlugs)[ShopId]}`;

export function shopCanonicalPath(id: ShopId): ShopPath {
  return `/shops/${shopSlugs[id]}`;
}
