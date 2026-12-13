import { canonicalUrl, pages, type DetailPath, type PagePath } from "./pages";
import { site } from "@/features/site-info/site";
import type { ShopPath } from "@/features/shops/location";
import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { locales } from "@/features/localization/locales";

export function catalogSection(category: string) {
  return m.seo_catalog_title({ category });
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
  const [section, description] = pages[path](m);
  return pageHead(path, path === "/" ? section : sectionTitle(section), description);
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
