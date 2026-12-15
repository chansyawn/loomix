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
import { datasetDocuments, documentTypes } from "./dataset-documents.ts";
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
  return { files, manifest, publishedAt, read };
}

async function languageIndex(
  { files, manifest, read }: Awaited<ReturnType<typeof indexSource>>,
  locale: Locale,
) {
  const language = resourceLocale(locale);
  // 所有商店视图包含同一份可见商店列表，选取传输量最小的一份。
  const shops = Object.values(shopSlugs).map((slug) => `shops/${slug}` as const);
  const candidates = shops.map((view) => ({ view, file: files.get(viewFile(language, view))! }));
  const { view, file } = candidates.sort((left, right) => left.file.bytes - right.file.bytes)[0]!;
  const [index, document] = await Promise.all([
    read(searchIndexFile(language), manifest.languages[language].searchIndex),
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
    documents: datasetDocuments(source.manifest, resources.resourceBaseUrl, source.publishedAt),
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
      for (const [pathname, source] of indexes.documents)
        this.emitFile({ type: "asset", fileName: pathname.slice(1), source });
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapXml() });
      for (const { locale, xml } of indexes.pages)
        this.emitFile({ type: "asset", fileName: sitemapPath(locale).slice(1), source: xml });
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = request.url?.split("?")[0] ?? "";
        const contentType = documentTypes.get(pathname);
        const locale = locales.find((language) => pathname === sitemapPath(language));
        if (!locale && pathname !== "/sitemap.xml" && !contentType) return next();
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.writeHead(405, { Allow: "GET, HEAD" }).end();
          return;
        }
        try {
          if (contentType) {
            const { manifest, publishedAt } = await indexSource(resources);
            response.setHeader("Content-Type", `${contentType}; charset=utf-8`);
            response.end(
              datasetDocuments(manifest, resources.resourceBaseUrl, publishedAt).get(pathname),
            );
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
