import type { SearchRecord } from "@loomix/schema/website-resources";
import { locales, type Locale } from "../localization/locales.ts";
import type { ShopPath } from "../shops/location.ts";
import { canonicalUrl, pages, type PagePath } from "./pages.ts";

const detailSections = {
  item: "omnidex",
  road: "construction/road",
  decalGroup: "construction/decal-group",
  decal: null,
  collection: "omnidex",
  neighbor: "neighbors",
  islet: "islets",
  vignette: "vignettes",
  region: null,
  themeSeason: null,
  flowerSeries: null,
  card: null,
  blueprint: null,
} as const satisfies Record<SearchRecord["kind"], string | null>;

export function sitemapLocations(locale: Locale, records: SearchRecord[], shops: ShopPath[]) {
  const paths: PagePath[] = Object.keys(pages) as (keyof typeof pages)[];
  paths.push(...shops);
  for (const { kind, id } of records) {
    const section = detailSections[kind];
    if (section) paths.push(`/${section}/${id}`);
  }
  return paths.map((path) => canonicalUrl(path, locale));
}

export function sitemapXml(urls?: string[]) {
  const locations = urls ?? locales.map((locale) => `${canonicalUrl("/", locale)}/sitemap.xml`);
  if (
    !locations.length ||
    locations.length > 50_000 ||
    new Set(locations).size !== locations.length
  )
    throw new Error("站点地图为空、存在重复地址或超过单文件地址上限");
  const root = urls ? "urlset" : "sitemapindex";
  const element = urls ? "url" : "sitemap";
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...locations.map((url) => `  <${element}><loc>${url}</loc></${element}>`),
    `</${root}>`,
    "",
  ].join("\n");
}
