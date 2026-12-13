import { m } from "@/paraglide/messages.js";
import { defaultParseSearch, type ParsedLocation } from "@tanstack/react-router";
import type { CatalogCardKind } from "@loomix/schema/catalog";
import { shopIdFromPath, shopLocation, shopsPath } from "@/features/shops/location";
import { omnidexItem, omnidexNavigation } from "./list-navigation";
import { type CardReference } from "./cards/data";

export const omnidexEntryPath = "/omnidex/$id";
export const omnidexEntryRouteId = "/omnidex_/$id";
export const dishRecipeAnchor = "dish-recipe";
export const furnitureRecipesAnchor = "furniture-recipes";
export const vignetteRequirementsAnchor = "vignette-requirements";
export type GameplayAnchorKind = "slot" | "requirement" | "vignette-support" | "recipe";

export function gameplayAnchor(kind: GameplayAnchorKind, id: number) {
  return `${kind}-${id}`;
}
export const plantDropsAnchor = "plant-drops";
export const omnidexCardChapters = {
  inspoCard: {
    id: "inspo-cards",
    get title() {
      return m.inspo_card();
    },
  },
  cookingRecipeItem: {
    id: "cooking-recipe-cards",
    get title() {
      return m.recipe_card();
    },
  },
  appearanceUnlockCard: {
    id: "appearance-unlock-cards",
    get title() {
      return m.appearance_card();
    },
  },
} as const;
export const purchaseOffersAnchor = "purchase-offers";
export const sellPricesAnchor = "sell-prices";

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
  fallback: OmnidexListDestination = { to: omnidexItem.to, search: {} },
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

export function omnidexEntryLocation(entry: { id: number }) {
  return {
    to: omnidexEntryPath as typeof omnidexEntryPath,
    params: { id: String(entry.id) },
    search: {},
  };
}

export function priceEntryLocation(id: number, hasPurchase: boolean) {
  return {
    ...omnidexEntryLocation({ id }),
    hash: hasPurchase ? purchaseOffersAnchor : sellPricesAnchor,
  };
}

export function omnidexCardLocation(cardKind: CatalogCardKind, targetId: number) {
  return {
    ...omnidexEntryLocation({ id: targetId }),
    hash: omnidexCardChapters[cardKind].id,
  };
}

export function cardReferenceLocation({ kind, targetId }: CardReference) {
  return omnidexCardLocation(kind, targetId);
}

export function houseLocation(neighborId: number) {
  return { to: "/neighbors/$id", params: { id: String(neighborId) }, hash: "house" } as const;
}

export type ItemDestination = { id: number; card?: CardReference; houseNeighborId?: number };

export function itemLocation(item: ItemDestination) {
  if (item.card) return cardReferenceLocation(item.card);
  if (item.houseNeighborId !== undefined) return houseLocation(item.houseNeighborId);
  return omnidexEntryLocation(item);
}

export function relatedItemLocation(item: ItemDestination & { browsable?: boolean }) {
  if (item.browsable === false && !item.card && item.houseNeighborId === undefined) return;
  return itemLocation(item);
}
