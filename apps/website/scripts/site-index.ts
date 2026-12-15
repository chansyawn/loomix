import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite-plus";
import { readPublishedDocument, verifyPublishedManifest } from "@loomix/resources/release";
import { ShopSchema } from "@loomix/schema/catalog";
import {
  datasetFile,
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
import { datasetPath } from "../src/features/resources/datasets.ts";
import { site } from "../src/features/site-info/site.ts";
import { sitemapLocations, sitemapXml } from "../src/features/site-seo/sitemap.ts";
import {
  localResourceManifest,
  verifyResourceVersion,
  type ResourceConfig,
} from "./resource-config.ts";

const shopList = z.object({
  visibleShops: ShopSchema.array().min(1),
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
  return { files, languages: manifest.languages, source: manifest.source, read };
}

function datasetIndex(
  { languages, source }: Awaited<ReturnType<typeof indexSource>>,
  base: string,
) {
  const { gameVersion, dataRevision, resourceRevision } = source;
  return JSON.stringify({
    gameVersion,
    dataRevision,
    resourceRevision,
    datasets: locales.map((locale) => {
      const language = resourceLocale(locale);
      return {
        locale,
        url: `https://${site.domain}${datasetPath(locale)}`,
        versionUrl: `${base}${datasetFile(language)}`,
        ...languages[language].dataset,
      };
    }),
  });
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
  const shopPaths = visibleShops.map(({ id }) => shopCanonicalPath(id));
  const urls = sitemapLocations(locale, SearchIndexSchema.parse(index), shopPaths);
  return { locale, shopPaths, xml: sitemapXml(urls) };
}

const sitemapPath = (locale: Locale) => `${localePrefix(locale)}/sitemap.xml`;

export async function buildSiteIndex(resources: ResourceConfig) {
  const source = await indexSource(resources);
  return {
    datasets: datasetIndex(source, resources.resourceBaseUrl),
    pages: await Promise.all(locales.map((locale) => languageIndex(source, locale))),
  };
}

export function siteIndex(
  resources: ResourceConfig,
  indexes: Awaited<ReturnType<typeof buildSiteIndex>> | undefined,
): Plugin {
  return {
    name: "website-site-index",
    generateBundle() {
      if (this.environment.name !== "client" || !indexes) return;
      this.emitFile({ type: "asset", fileName: "datasets.json", source: indexes.datasets });
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapXml() });
      for (const { locale, xml } of indexes.pages)
        this.emitFile({ type: "asset", fileName: sitemapPath(locale).slice(1), source: xml });
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = request.url?.split("?")[0];
        const locale = locales.find((language) => pathname === sitemapPath(language));
        if (!locale && pathname !== "/sitemap.xml" && pathname !== "/datasets.json") return next();
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.writeHead(405, { Allow: "GET, HEAD" }).end();
          return;
        }
        try {
          if (pathname === "/datasets.json") {
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(datasetIndex(await indexSource(resources), resources.resourceBaseUrl));
            return;
          }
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
