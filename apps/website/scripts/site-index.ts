import { datasetFile } from "@loomix/schema/dataset";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite-plus";
import { readPublishedDocument, verifyPublishedManifest } from "@loomix/resources/release";
import { ShopSchema } from "@loomix/schema/catalog";
import {
  createImageResolver,
  parseImageIndex,
  sharedAssetPath,
  type ImageRef,
} from "@loomix/schema/assets";
import sharp from "sharp";
import {
  WebsiteDatasetSchema,
  WEBSITE_IMAGE_INDEX_FILE,
  decodeView,
  SearchIndexSchema,
  searchIndexFile,
  type WebsiteViewLocale,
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
import { seasonNavigation } from "../src/features/seasons/navigation-index.ts";
import type { SeasonsData } from "../src/features/seasons/data.ts";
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
  async function readBytes(file: string, digest: WebsiteFileDigest) {
    const bytes =
      resources.source === "local"
        ? await readFile(path.join(resources.directory, file))
        : await readPublishedDocument(
            resources.resourceBaseUrl,
            file.startsWith("assets/") ? sharedAssetPath(file) : file,
          );
    if (
      bytes.length !== digest.bytes ||
      createHash("sha256").update(bytes).digest("hex") !== digest.sha256
    )
      throw new Error(`站点索引资料校验失败：${file}`);
    return bytes;
  }
  async function read(file: string, digest: WebsiteFileDigest) {
    return JSON.parse((await readBytes(file, digest)).toString("utf8")) as unknown;
  }

  const files = new Map(manifest.views.files.map((file) => [file.path, file]));
  return { files, manifest, publishedAt, read, readBytes };
}

type IndexSource = Awaited<ReturnType<typeof indexSource>>;

async function searchRecords(
  { manifest, read }: IndexSource,
  language: WebsiteViewLocale = manifest.locale,
) {
  const index = await read(searchIndexFile(language), manifest.languages[language].searchIndex);
  return SearchIndexSchema.parse(index);
}

// 奖励、材料和商店等投影共用物品 ID。只向页面提供道具的 ID，避免为每个图文引用重复传输类型。
function utilityItemIds(records: Awaited<ReturnType<typeof searchRecords>>) {
  return records.flatMap((record) =>
    record.kind === "item" && record.itemKind === "utilityItem" ? [record.id] : [],
  );
}

async function languageIndex(source: IndexSource, locale: Locale) {
  const { files, read } = source;
  const language = resourceLocale(locale);
  // 所有商店视图包含同一份可见商店列表，选取传输量最小的一份。
  const shops = Object.values(shopSlugs).map((slug) => `shops/${slug}` as const);
  const candidates = shops.map((view) => ({ view, file: files.get(viewFile(language, view))! }));
  const { view, file } = candidates.sort((left, right) => left.file.bytes - right.file.bytes)[0]!;
  const [index, document] = await Promise.all([
    searchRecords(source, language),
    read(file.path, file),
  ]);
  const { visibleShops } = shopList.parse(decodeView(document, language, view).data);
  const shopPaths = visibleShops.map(({ id }) => shopCanonicalPath(id));
  const urls = sitemapLocations(locale, index, shopPaths);
  return { locale, shopPaths, xml: sitemapXml(urls), utilityItemIds: utilityItemIds(index) };
}

const sitemapPath = (locale: Locale) => `${localePrefix(locale)}/sitemap.xml`;

async function seasonIndex({ manifest, files, read }: IndexSource) {
  const key = "seasons/index";
  const file = files.get(viewFile(manifest.locale, key))!;
  const document = await read(file.path, file);
  const { seasons } = decodeView(document, manifest.locale, key).data as SeasonsData;
  return seasonNavigation(seasons);
}

async function searchImages(
  { manifest, read, readBytes }: Awaited<ReturnType<typeof indexSource>>,
  thumbnails?: Map<string, Buffer>,
) {
  const [dataset, images] = await Promise.all([
    read(datasetFile(manifest.locale), manifest.languages[manifest.locale].dataset),
    read(WEBSITE_IMAGE_INDEX_FILE, manifest.imageIndex),
  ]);
  const { catalog, neighbors, construction, starsea, vignettes, themeSeasons } =
    WebsiteDatasetSchema.parse(dataset);
  const imageIndex = parseImageIndex(images);
  const resolve = createImageResolver(imageIndex);
  const files: Record<string, string> = {};
  function add(kind: string, id: number, image: ImageRef | null) {
    const file = resolve(image);
    if (file) files[`${kind}/${id}`] = file;
  }
  for (const season of themeSeasons) add("themeSeason", season.id, season.image);
  for (const item of catalog.items) add("item", item.id, item.image);
  for (const series of catalog.collections) {
    const cover =
      series.memberIds?.map((id) => files[`item/${id}`]).find(Boolean) ?? resolve(series.image);
    if (cover) files[`collection/${series.id}`] = cover;
  }
  for (const neighbor of neighbors.neighbors) add("neighbor", neighbor.id, neighbor.images.role);
  for (const road of construction.roads) add("road", road.id, road.image);
  for (const group of construction.decalGroups) {
    if (group.unlockItemId === null) add("decalGroup", group.id, group.image);
    else add("item", group.unlockItemId, group.image);
  }
  for (const decal of construction.decals) add("decal", decal.id, decal.image);
  for (const region of starsea.regions) add("region", region.id, region.stationImage);
  for (const islet of starsea.islets) add("islet", islet.id, islet.illustration);
  for (const template of vignettes.templates) add("vignette", template.id, template.illustration);
  if (thumbnails) {
    const sources = new Map(imageIndex.images.map((image) => [image.file, image]));
    const scenes = Object.entries(files).filter(([key]) => /^(region|islet)\//.test(key));
    for (let start = 0; start < scenes.length; start += 6) {
      await Promise.all(
        scenes.slice(start, start + 6).map(async ([key, file]) => {
          const bytes = await readBytes(file, sources.get(file)!);
          const thumbnail = await sharp(bytes)
            .resize({ width: 128, withoutEnlargement: true })
            .webp()
            .toBuffer();
          const hash = createHash("sha256").update(thumbnail).digest("hex").slice(0, 8);
          const filename = `assets/search-${key.replace("/", "-")}-${hash}.webp`;
          thumbnails.set(filename, thumbnail);
          files[key] = `/${filename}`;
        }),
      );
    }
  }
  return JSON.stringify(files);
}

export async function buildSiteIndex(resources: ResourceConfig) {
  const source = await indexSource(resources);
  const thumbnails = new Map<string, Buffer>();
  const [images, pages, seasons] = await Promise.all([
    searchImages(source, thumbnails),
    Promise.all(locales.map((locale) => languageIndex(source, locale))),
    seasonIndex(source),
  ]);
  return {
    documents: datasetDocuments(source.manifest, resources.resourceBaseUrl, source.publishedAt),
    images,
    thumbnails,
    pages,
    seasons,
  };
}

export function siteIndex(
  resources: ResourceConfig,
  indexes: Awaited<ReturnType<typeof buildSiteIndex>> | undefined,
): Plugin {
  const imagePath = indexes
    ? `/assets/search-images-${createHash("sha256").update(indexes.images).digest("hex").slice(0, 8)}.json`
    : "/search-images.json";
  let pendingImages: Promise<string> | undefined;
  return {
    name: "website-site-index",
    async config(_, { mode }) {
      const source = !indexes && mode !== "test" ? await indexSource(resources) : undefined;
      const ids =
        indexes?.pages[0]?.utilityItemIds ??
        (source ? utilityItemIds(await searchRecords(source)) : []);
      const seasons = indexes?.seasons ?? (source ? await seasonIndex(source) : {});
      return {
        define: {
          __SEARCH_IMAGES_URL__: JSON.stringify(imagePath),
          __UTILITY_ITEM_IDS__: JSON.stringify(ids),
          __SEASON_NAVIGATION__: JSON.stringify(seasons),
        },
      };
    },
    generateBundle() {
      if (this.environment.name !== "client" || !indexes) return;
      this.emitFile({ type: "asset", fileName: imagePath.slice(1), source: indexes.images });
      for (const [fileName, source] of indexes.thumbnails)
        this.emitFile({ type: "asset", fileName, source });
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
        if (!locale && pathname !== "/sitemap.xml" && !contentType && pathname !== imagePath)
          return next();
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.writeHead(405, { Allow: "GET, HEAD" }).end();
          return;
        }
        try {
          if (pathname === imagePath) {
            pendingImages ??= indexSource(resources)
              .then(searchImages)
              .catch((error: unknown) => {
                pendingImages = undefined;
                throw error;
              });
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.end(await pendingImages);
            return;
          }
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
