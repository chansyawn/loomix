import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite-plus";
import { readPublishedDocument, verifyPublishedManifest } from "@loomix/resources/release";
import { ShopSchema } from "@loomix/schema/catalog";
import {
  decodeView,
  SearchIndexSchema,
  searchIndexFile,
  shopSlugs,
  viewFile,
  type WebsiteFileDigest,
} from "@loomix/schema/website-resources";
import { z } from "zod";
import {
  locales,
  localePrefix,
  resourceLocale,
  type Locale,
} from "../src/features/localization/locales.ts";
import { shopCanonicalPath } from "../src/features/shops/location.ts";
import { sitemapLocations, sitemapXml } from "../src/features/site-seo/sitemap.ts";
import {
  localResourceManifest,
  verifyResourceVersion,
  type ResourceConfig,
} from "./resource-config.ts";

const shopList = z.object({
  visibleShops: ShopSchema.transform(({ id, name }) => ({ id, name }))
    .array()
    .min(1),
});

async function indexSource(resources: ResourceConfig) {
  const { manifest, publishedAt } =
    resources.source === "local"
      ? { manifest: localResourceManifest(resources.directory), publishedAt: undefined }
      : await verifyPublishedManifest(
          resources.resourceBaseUrl,
          fetch,
          undefined,
          resources.manifestSha256,
        );
  if (resources.source === "remote") verifyResourceVersion(resources, manifest, publishedAt);
  async function read(file: string, digest: WebsiteFileDigest) {
    const bytes =
      resources.source === "local"
        ? await readFile(path.join(resources.directory, file))
        : await readPublishedDocument(resources.resourceBaseUrl, file);
    if (
      bytes.length !== digest.bytes ||
      createHash("sha256").update(bytes).digest("hex") !== digest.sha256
    )
      throw new Error(`站点索引资料校验失败：${file}`);
    return JSON.parse(bytes.toString("utf8")) as unknown;
  }

  const files = new Map(manifest.views.files.map((file) => [file.path, file]));
  return { files, languages: manifest.languages, read };
}

async function languageIndex(
  { files, languages, read }: Awaited<ReturnType<typeof indexSource>>,
  locale: Locale,
) {
  const language = resourceLocale(locale);
  // 所有商店视图包含同一份可见商店列表，选取传输量最小的一份。
  const shops = Object.values(shopSlugs).map((slug) => `shops/${slug}` as const);
  const candidates = shops.map((view) => ({ view, file: files.get(viewFile(language, view))! }));
  const { view, file } = candidates.sort((left, right) => left.file.bytes - right.file.bytes)[0]!;
  const [index, document] = await Promise.all([
    read(searchIndexFile(language), languages[language].searchIndex),
    read(file.path, file),
  ]);
  const { visibleShops } = shopList.parse(decodeView(document, language, view).data);
  const urls = sitemapLocations(
    locale,
    SearchIndexSchema.parse(index),
    visibleShops.map(({ id }) => shopCanonicalPath(id)),
  );
  return { locale, visibleShops, xml: sitemapXml(urls) };
}

const sitemapPath = (locale: Locale) => `${localePrefix(locale)}/sitemap.xml`;

export function siteIndex(resources: ResourceConfig): Plugin {
  let indexes: Awaited<ReturnType<typeof languageIndex>>[] = [];
  return {
    name: "website-site-index",
    async config(_, { command }) {
      if (command === "build") {
        const source = await indexSource(resources);
        indexes = await Promise.all(locales.map((locale) => languageIndex(source, locale)));
      }
      const shops = Object.fromEntries(
        indexes.map(({ locale, visibleShops }) => [locale, visibleShops]),
      );
      return { define: { __WEBSITE_SHOPS__: JSON.stringify(indexes.length ? shops : null) } };
    },
    generateBundle() {
      if (this.environment.name !== "client") return;
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapXml() });
      for (const { locale, xml } of indexes)
        this.emitFile({ type: "asset", fileName: sitemapPath(locale).slice(1), source: xml });
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = request.url?.split("?")[0];
        const locale = locales.find((language) => pathname === sitemapPath(language));
        if (!locale && pathname !== "/sitemap.xml") return next();
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.writeHead(405, { Allow: "GET, HEAD" }).end();
          return;
        }
        try {
          const xml = locale
            ? (await languageIndex(await indexSource(resources), locale)).xml
            : sitemapXml();
          response.setHeader("Content-Type", "application/xml; charset=utf-8");
          response.end(xml);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
