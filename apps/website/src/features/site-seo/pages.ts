import type { FileRoutesByTo } from "@/routeTree.gen";
import type { ShopPath } from "../shops/location.ts";
import { localePrefix, type Locale } from "../localization/locales.ts";
import { site } from "../site-info/site.ts";

type Messages = typeof import("@/paraglide/messages.js").m;

export const pages = {
  "/": (m) => [m.site_title(), m.site_description()],
  "/omnidex": (m) => [m.seo_omnidex_title(), m.seo_omnidex()],
  "/furniture": (m) => [m.seo_catalog_title({ category: m.nav_furniture() }), m.seo_furniture()],
  "/plants": (m) => [m.seo_catalog_title({ category: m.nav_plants() }), m.seo_plants()],
  "/creatures": (m) => [m.seo_catalog_title({ category: m.nav_creatures() }), m.seo_creatures()],
  "/clothing": (m) => [m.seo_catalog_title({ category: m.nav_clothing() }), m.seo_clothing()],
  "/dishes": (m) => [m.seo_dishes_title(), m.seo_dishes()],
  "/miscellaneous": (m) => [
    m.seo_catalog_title({ category: m.nav_miscellaneous() }),
    m.seo_miscellaneous(),
  ],
  "/construction": (m) => [
    m.seo_catalog_title({ category: m.nav_construction() }),
    m.seo_construction(),
  ],
  "/neighbors": (m) => [m.seo_catalog_title({ category: m.nav_neighbors() }), m.seo_neighbors()],
  "/starsea": (m) => [m.seo_catalog_title({ category: m.search_islet() }), m.seo_starsea()],
  "/vignettes": (m) => [m.seo_catalog_title({ category: m.nav_vignettes() }), m.seo_vignettes()],
  "/flowers": (m) => [m.seo_flowers_title(), m.seo_flowers()],
  "/hair-dyeing": (m) => [m.nav_hair_dyeing(), m.seo_hair_dyeing()],
  "/fertilizer": (m) => [m.fertilizer_calculator(), m.seo_fertilizer()],
} satisfies Partial<Record<keyof FileRoutesByTo, (m: Messages) => [string, string]>>;

export type DetailPath =
  `/${"omnidex" | "neighbors" | "islets" | "vignettes" | "construction/road" | "construction/decal-group"}/${number}`;
export type PagePath = keyof typeof pages | ShopPath | DetailPath;

export function canonicalUrl(path: PagePath, locale: Locale) {
  return `https://${site.domain}${localePrefix(locale)}${path === "/" ? "" : path}`;
}
