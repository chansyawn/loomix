import type { FileRoutesByTo } from "@/routeTree.gen";
import { site } from "@/features/site-info/site";
import type { ShopPath } from "@/features/shops/location";
import { getLocale, localizeUrl } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { locales, type Locale } from "@/features/localization/locales";
import { findNavigationItem } from "@/features/site-shell/navigation";

export type StaticRoutePath = Exclude<keyof FileRoutesByTo, `${string}$${string}`>;
type PagePath = StaticRoutePath | ShopPath;

export function canonicalUrl(path: PagePath, locale: Locale = getLocale()): string {
  return localizeUrl(new URL(path, `https://${site.domain}`), { locale }).href;
}

export function formatPageTitle(title: string): string {
  return `${title}｜${m.site_name()}`;
}

export function pageHead(path: PagePath, title: string, description: string) {
  const locale = getLocale();
  const isShop = path.startsWith("/shops/");
  const { item } = findNavigationItem(path);
  const section = item?.compactTitle ?? item?.title ?? title;
  const localizedTitle = path === "/" ? m.site_title() : formatPageTitle(section);
  return {
    meta: [
      { title: locale === "zh-Hans" && path !== "/" && !isShop ? title : localizedTitle },
      {
        name: "description",
        content:
          locale === "zh-Hans" || isShop
            ? description
            : path === "/"
              ? m.site_description()
              : m.seo_section({ section }),
      },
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
