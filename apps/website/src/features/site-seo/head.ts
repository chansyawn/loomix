import type { FileRoutesByTo } from "@/routeTree.gen";
import { site } from "@/features/site-info/site";
import type { ShopPath } from "@/features/shops/location";
import { getLocale, localizeUrl } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { locales, type Locale } from "@/features/localization/locales";

export type StaticRoutePath = Exclude<keyof FileRoutesByTo, `${string}$${string}`>;
type PagePath = StaticRoutePath | ShopPath;

export function canonicalUrl(path: PagePath, locale: Locale = getLocale()): string {
  return localizeUrl(new URL(path, `https://${site.domain}`), { locale }).href;
}

export function pageHead(path: PagePath, title: string, description: string) {
  const locale = getLocale();
  return {
    meta: [
      { title: path === "/" ? title : m.seo_title({ section: title, site: m.site_name() }) },
      { name: "description", content: description },
    ],
    links: [
      { rel: "canonical", href: canonicalUrl(path, locale) },
      ...locales.map((language) => ({
        rel: "alternate",
        hrefLang: language,
        href: canonicalUrl(path, language),
      })),
    ],
  };
}

export function unindexedPageHead() {
  return { meta: [{ name: "robots", content: "noindex" }] };
}
