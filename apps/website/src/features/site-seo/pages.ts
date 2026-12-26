import type { FileRoutesByTo } from "@/routeTree.gen";
import type { ShopPath } from "../shops/location.ts";
import { localePrefix, type Locale } from "../localization/locales.ts";
import { site } from "../site-info/site.ts";

export const pages = {
  "/": "ssr",
  "/omnidex": "prerender",
  "/furniture": "prerender",
  "/plants": "prerender",
  "/creatures": "prerender",
  "/clothing": "prerender",
  "/dishes": "prerender",
  "/miscellaneous": "prerender",
  "/construction": "prerender",
  "/neighbors": "prerender",
  "/seasons": "ssr",
  "/starsea": "prerender",
  "/vignettes": "prerender",
  "/life-guide": "prerender",
  "/flowers": "prerender",
  "/hair-dyeing": "prerender",
  "/fertilizer": "prerender",
} as const satisfies Partial<Record<keyof FileRoutesByTo, "prerender" | "ssr">>;

export type DetailPath =
  `/${"omnidex" | "neighbors" | "islets" | "vignettes" | "construction/road" | "construction/decal-group"}/${number}`;
export type PagePath = keyof typeof pages | ShopPath | DetailPath;

export function canonicalUrl(path: PagePath, locale: Locale) {
  return `https://${site.domain}${localePrefix(locale)}${path === "/" ? "" : path}`;
}
