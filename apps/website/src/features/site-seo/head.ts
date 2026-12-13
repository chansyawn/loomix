import type { FileRoutesByTo } from "@/routeTree.gen";
import { site } from "@/features/site-info/site";
import type { ShopPath } from "@/features/shops/location";
import { getLocale, localizeUrl } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { locales, type Locale } from "@/features/localization/locales";

export function catalogSection(category: string) {
  return m.seo_catalog_title({ category });
}

export const pages = {
  "/": [m.site_title, m.site_description],
  "/omnidex": [m.seo_omnidex_title, m.seo_omnidex],
  "/furniture": [() => catalogSection(m.nav_furniture()), m.seo_furniture],
  "/plants": [() => catalogSection(m.nav_plants()), m.seo_plants],
  "/creatures": [() => catalogSection(m.nav_creatures()), m.seo_creatures],
  "/clothing": [() => catalogSection(m.nav_clothing()), m.seo_clothing],
  "/dishes": [m.seo_dishes_title, m.seo_dishes],
  "/miscellaneous": [() => catalogSection(m.nav_miscellaneous()), m.seo_miscellaneous],
  "/construction": [() => catalogSection(m.nav_construction()), m.seo_construction],
  "/neighbors": [() => catalogSection(m.nav_neighbors()), m.seo_neighbors],
  "/starsea": [() => catalogSection(m.search_islet()), m.seo_starsea],
  "/vignettes": [() => catalogSection(m.nav_vignettes()), m.seo_vignettes],
  "/flowers": [m.seo_flowers_title, m.seo_flowers],
  "/hair-dyeing": [m.nav_hair_dyeing, m.seo_hair_dyeing],
  "/fertilizer": [m.fertilizer_calculator, m.seo_fertilizer],
} as const satisfies Partial<Record<keyof FileRoutesByTo, readonly [() => string, () => string]>>;

export type DetailPath =
  `/${"omnidex" | "neighbors" | "islets" | "vignettes" | "construction/road" | "construction/decal-group"}/${number}`;
type PagePath = keyof typeof pages | ShopPath | DetailPath;

export function canonicalUrl(path: PagePath, locale: Locale = getLocale()): string {
  return localizeUrl(new URL(path, `https://${site.domain}`), { locale }).href;
}

function pageHead(path: PagePath, title: string, description: string) {
  const locale = getLocale();
  const href = canonicalUrl(path, locale);
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: href },
      { property: "og:site_name", content: m.site_name() },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `https://${site.domain}/logo.png` },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "canonical", href },
      ...locales.map((language) => ({
        rel: "alternate",
        hrefLang: language,
        href: canonicalUrl(path, language),
      })),
    ],
  };
}

function sectionTitle(section: string, name?: string) {
  const title = m.seo_title({ section, site: m.site_name() });
  return name ? m.seo_detail_title({ name, section: title }) : title;
}

export function staticPageHead(path: keyof typeof pages) {
  const [section, description] = pages[path];
  const title = path === "/" ? section() : sectionTitle(section());
  return pageHead(path, title, description());
}

export function shopHead(path: ShopPath, name: string) {
  return pageHead(path, sectionTitle(m.nav_shops(), name), m.seo_shop({ name }));
}

export function detailHead(
  path: DetailPath,
  name: string,
  section: string,
  ...summary: (string | null | undefined)[]
) {
  const title = sectionTitle(section, name);
  return pageHead(path, title, [name, ...summary].filter(Boolean).join(" · "));
}
