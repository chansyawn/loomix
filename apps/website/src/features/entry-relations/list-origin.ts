import { defaultParseSearch, type ParsedLocation } from "@tanstack/react-router";
import { shopIdFromPath, shopLocation, shopsPath } from "@/features/shops/location";
import { omnidexItem, omnidexNavigation } from "@/features/omnidex/list-navigation";
import { toolsNavigation } from "@/features/site-shell/tools-navigation";

const originItems = [...omnidexNavigation.items, ...toolsNavigation.items];

export type ListOrigin = { href: string; index: number };
declare module "@tanstack/react-router" {
  interface HistoryState {
    listOrigin?: ListOrigin;
  }
}

export function listPath(href: string) {
  const pathname = href.split(/[?#]/)[0];
  if (pathname === shopsPath || (pathname && shopIdFromPath(pathname))) return shopsPath;
  if (
    pathname === "/seasons" ||
    pathname === "/handbook" ||
    pathname === "/neighbors" ||
    pathname === "/starsea" ||
    pathname === "/vignettes"
  )
    return pathname;
  return originItems.find((item) => item.to === pathname)?.to;
}

export function listOrigin(location: ParsedLocation): ListOrigin | undefined {
  if (listPath(location.pathname))
    return { href: location.href, index: location.state.__TSR_index };
  const origin = location.state.listOrigin;
  if (
    origin &&
    listPath(origin.href) &&
    Number.isInteger(origin.index) &&
    origin.index >= 0 &&
    origin.index < location.state.__TSR_index
  )
    return origin;
}

export function listOriginPath(location: ParsedLocation) {
  const origin = listOrigin(location);
  return origin && listPath(origin.href);
}

export type ListDestination = {
  to: NonNullable<ReturnType<typeof listPath>>;
  search: Record<string, unknown>;
};

export function listReturnLocation(
  origin: ListOrigin | undefined,
  fallback: ListDestination = { to: omnidexItem.to, search: {} },
) {
  if (origin) {
    const to = listPath(origin.href);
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
