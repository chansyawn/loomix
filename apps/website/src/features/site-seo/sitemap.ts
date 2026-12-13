import {
  searchIndexFile,
  SearchIndexSchema,
  type SearchRecord,
} from "@loomix/schema/website-resources";
import { locales, type Locale } from "@/features/localization/locales";
import { readResourceJson } from "@/features/resources/read-json";
import { currentResourceLocale } from "@/features/resources/views";
import { loadShop } from "@/features/shops/data";
import { defaultShopId, shopCanonicalPath, type ShopPath } from "@/features/shops/location";
import { canonicalUrl, pages, type DetailPath } from "./head";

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
  flowerSeries: null,
  card: null,
  blueprint: null,
} as const satisfies Record<SearchRecord["kind"], string | null>;

export function sitemapLocations(locale: Locale, records: SearchRecord[], shops: ShopPath[]) {
  const paths: (keyof typeof pages | DetailPath | ShopPath)[] = Object.keys(
    pages,
  ) as (keyof typeof pages)[];
  paths.push(...shops);
  for (const { kind, id } of records) {
    const section = detailSections[kind];
    if (section) paths.push(`/${section}/${id}`);
  }
  return paths.map((path) => canonicalUrl(path, locale));
}

async function localizedLocations(locale: Locale) {
  const [records, { visibleShops }] = await Promise.all([
    readResourceJson(
      {
        path: searchIndexFile(currentResourceLocale()),
        kind: "search-index",
        decode: (input) => SearchIndexSchema.parse(input),
        httpError: (status) => new Error(`无法加载搜索索引：${status}`),
      },
      fetch,
    ),
    loadShop(defaultShopId),
  ]);
  return sitemapLocations(
    locale,
    records,
    visibleShops.map(({ id }) => shopCanonicalPath(id)),
  );
}

export async function sitemapResponse(request: Request) {
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const pathname = new URL(request.url).pathname;
  const locale = locales.find((language) => pathname === `/${language.toLowerCase()}/sitemap.xml`);
  if (!locale && pathname !== "/sitemap.xml") return new Response(null, { status: 404 });
  const headers = {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  };
  if (request.method === "HEAD") return new Response(null, { headers });
  const root = locale ? "urlset" : "sitemapindex";
  const element = locale ? "url" : "sitemap";
  const locations = locale
    ? await localizedLocations(locale)
    : locales.map((language) => `${canonicalUrl("/", language)}/sitemap.xml`);
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...locations.map((url) => `  <${element}><loc>${url}</loc></${element}>`),
    `</${root}>`,
    "",
  ].join("\n");
  return new Response(xml, { headers });
}
