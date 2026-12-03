import { defaultParseSearch, type ParsedLocation } from "@tanstack/react-router";
import { catalogItem, omnidexNavigation } from "./list-navigation";

import {
  catalogEntryLocation,
  dishRecipeLocation,
} from "@loomix/schema/website-views/omnidex/entry-links";
export * from "@loomix/schema/website-views/omnidex/entry-links";

export const catalogEntryRouteId = "/catalog_/$id";

export type OmnidexOrigin = { href: string; index: number };
declare module "@tanstack/react-router" {
  interface HistoryState {
    omnidexOrigin?: OmnidexOrigin;
  }
}

export function omnidexListPath(href: string) {
  const pathname = href.split(/[?#]/)[0];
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
      return { to, search: defaultParseSearch(url.search), hash: url.hash.slice(1) };
    }
  }
  return { ...fallback, hash: "" };
}

export function relatedItemLocation(item: {
  id: number;
  browsable?: boolean;
  cookingProductId?: number;
}) {
  if (item.cookingProductId !== undefined) return dishRecipeLocation(item.cookingProductId);
  return item.browsable === false ? undefined : catalogEntryLocation(item);
}
