import { defaultParseSearch, type ParsedLocation } from "@tanstack/react-router";
import { hasCatalogItemDetail, type ListedItem } from "@loomix/schema/catalog";
import { shopIdFromPath, shopLocation, shopsPath } from "@/features/shops/location";
import { catalogItem, omnidexNavigation } from "./list-navigation";

export const catalogEntryPath = "/catalog/$id";
export const catalogEntryRouteId = "/catalog_/$id";
export const dishRecipeAnchor = "dish-recipe";
export const furnitureRecipesAnchor = "furniture-recipes";
export const appearanceUnlockCardsAnchor = "appearance-unlock-cards";
export const purchaseOffersAnchor = "purchase-offers";
export const recyclePricesAnchor = "recycle-prices";

export type OmnidexOrigin = { href: string; index: number };
declare module "@tanstack/react-router" {
  interface HistoryState {
    omnidexOrigin?: OmnidexOrigin;
  }
}

export function omnidexListPath(href: string) {
  const pathname = href.split(/[?#]/)[0];
  if (pathname && shopIdFromPath(pathname)) return shopsPath;
  return omnidexNavigation.items.find((item) => item.to === pathname)?.to;
}

export function omnidexOrigin(location: ParsedLocation): OmnidexOrigin | undefined {
  if (omnidexListPath(location.pathname))
    return { href: location.href, index: location.state.__TSR_index };
  const origin = location.state.omnidexOrigin;
  if (
    origin &&
    omnidexListPath(origin.href) &&
    Number.isInteger(origin.index) &&
    origin.index >= 0 &&
    origin.index < location.state.__TSR_index
  )
    return origin;
}

export function omnidexOriginPath(location: ParsedLocation) {
  const origin = omnidexOrigin(location);
  return origin && omnidexListPath(origin.href);
}

export type OmnidexListDestination = {
  to: NonNullable<ReturnType<typeof omnidexListPath>>;
  search: Record<string, unknown>;
};

export function omnidexReturnLocation(
  origin: OmnidexOrigin | undefined,
  fallback: OmnidexListDestination = { to: catalogItem.to, search: {} },
) {
  if (origin) {
    const to = omnidexListPath(origin.href);
    if (to) {
      const url = new URL(origin.href, "https://loomix.invalid");
      const search = defaultParseSearch(url.search);
      const hash = url.hash.slice(1);
      const shopId = shopIdFromPath(url.pathname);
      return shopId ? { ...shopLocation(shopId), search, hash } : { to, search, hash };
    }
  }
  return { ...fallback, hash: "" };
}

export function catalogEntryLocation(entry: { id: number }) {
  return {
    to: catalogEntryPath as typeof catalogEntryPath,
    params: { id: String(entry.id) },
    search: {},
  };
}

export function priceEntryLocation(id: number, hasPurchase: boolean) {
  return {
    ...catalogEntryLocation({ id }),
    hash: hasPurchase ? purchaseOffersAnchor : recyclePricesAnchor,
  };
}

export function dishRecipeLocation(dishId: number) {
  return { ...catalogEntryLocation({ id: dishId }), hash: dishRecipeAnchor };
}

export function catalogCardLocation(item: ListedItem, items: ReadonlyMap<number, ListedItem>) {
  if (item.kind === "appearanceUnlockCard") {
    const appearance = items.get(item.unlocksAppearanceId);
    if (appearance?.kind === "appearance")
      return { ...catalogEntryLocation(appearance), hash: appearanceUnlockCardsAnchor };
  }
  if (item.kind === "inspoCard") {
    const product = items.get(item.recipe.productId);
    if (product && hasCatalogItemDetail(product))
      return {
        ...catalogEntryLocation(product),
        hash: product.kind === "furniture" ? furnitureRecipesAnchor : undefined,
      };
  }
  if (item.kind === "cookingRecipeItem" && items.get(item.productId)?.kind === "dish")
    return dishRecipeLocation(item.productId);
}

export function relatedItemLocation(item: {
  id: number;
  browsable?: boolean;
  cookingProductId?: number;
}) {
  if (item.cookingProductId !== undefined) return dishRecipeLocation(item.cookingProductId);
  return item.browsable === false ? undefined : catalogEntryLocation(item);
}
