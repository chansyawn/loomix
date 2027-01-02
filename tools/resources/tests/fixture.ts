import { emptyConceptIcons, videoPoster } from "@loomix/schema/assets";
import { context, material, source } from "../../../packages/schema/tests/fixture.ts";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { datasetFile, emptyDataset } from "@loomix/schema/dataset";
import type { Dataset } from "@loomix/schema/dataset";
import type { ImageIndex } from "@loomix/schema/assets";
import {
  createViewEncoder,
  projectLifeGuide,
  omnidexDetailId,
  websiteViewLocales,
  WebsiteResourceManifestSchema,
  WEBSITE_IMAGE_INDEX_FILE,
  searchIndexFile,
  staticViewPaths,
  viewFile,
  websiteViewPaths,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_VIDEO_INVENTORY_FILE,
  type WebsiteVideo,
  buildSearchIndex,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  type WebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { sha256 } from "../src/files.ts";
export const webp = Buffer.from(
  "UklGRuYAAABXRUJQVlA4WAoAAAAQAAAA/wAA/wAAQUxQSBIAAAABB1DAiAgAKNL//xTR/9T//gNWUDggrgAAADARAJ0BKgABAAE+bTaZSaQjIqEgKACADYlpbuF2sR7cAAAWlsnIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32rAAP7/XGb//ztbDEFS//+tt383sqAAAAAAAAAAAA==",
  "base64",
);
export const imageKey = `assets/${sha256(webp)}.webp`;
export const remoteImageKey = `images/${sha256(webp)}.webp`;

export async function writeGuideFixture(directory: string, payload: Buffer) {
  const { dataset, imageIndex } = await writeFixture(directory);
  const assetId = sha256(Buffer.from("source"));
  const icon = imageIndex.images[0]!;
  imageIndex.images.push({ ...icon, ...videoPoster(assetId) });
  dataset.lifeGuide.categories.push({
    id: 1,
    name: "基础",
    icon: { assetId: icon.assetId, variant: icon.variant },
  });
  const keyboard = { title: "拾取", body: [{ text: "按下按键" }], image: null, video: assetId };
  dataset.lifeGuide.pages.push({
    id: 1,
    categoryId: 1,
    groupId: 1,
    page: 1,
    keyboard,
    touch: { ...keyboard, body: [{ text: "点击按钮" }] },
  });
  const video = {
    assetId,
    sha256: sha256(payload),
    bytes: payload.length,
    width: 256,
    height: 256,
    durationMs: 2500,
  };
  const manifest = await writeDocuments(directory, dataset, imageIndex, [video]);
  return { manifest, video, dataset, imageIndex };
}

export { context, source };
export function emptyWebsiteResources() {
  return {
    dataset: emptyDataset(context, source),
    imageIndex: { conceptIcons: emptyConceptIcons(), images: [] } as ImageIndex,
  };
}
export async function writeFixture(directory: string, imageCount = 1, payloads?: Buffer[]) {
  const { dataset, imageIndex } = emptyWebsiteResources();
  await mkdir(path.join(directory, "assets"), { recursive: true });
  for (let i = 0; i < imageCount; i++) {
    const chunk = Buffer.alloc(8 + i * 2);
    chunk.write("JUNK");
    chunk.writeUInt32LE(i * 2, 4);
    const bytes = payloads?.[i] ?? (i === 0 ? webp : Buffer.concat([webp, chunk]));
    if (!payloads && i) bytes.writeUInt32LE(bytes.length - 8, 4);
    const hash = sha256(bytes),
      file = `assets/${hash}.webp`;
    const image = { assetId: `image-${i}`, variant: "icon" as const };
    dataset.catalog.items.push({ ...material(i + 1), image });
    imageIndex.images.push({
      ...image,
      file,
      sha256: hash,
      bytes: bytes.length,
      width: 256,
      height: 256,
    });
    await writeFile(path.join(directory, file), bytes);
  }
  return { dataset, imageIndex, manifest: await writeDocuments(directory, dataset, imageIndex) };
}

export async function writeDocuments(
  directory: string,
  dataset: Dataset,
  imageIndex: ImageIndex,
  videoInventory: WebsiteVideo[] = [],
) {
  const { datasetId } = dataset.context;
  async function writeDocument(key: string, data: unknown) {
    const bytes = Buffer.from(JSON.stringify(data));
    await writeFile(path.join(directory, key), bytes);
    return { sha256: sha256(bytes), bytes: bytes.length };
  }

  const emptyMap = new Map();
  const viewData: Record<string, unknown> = {
    "home/birthdays": [],
    "seasons/index": { seasons: [], ordinaryCurrencies: [] },
    "omnidex/rewards": { collections: [], categories: [] },
    "omnidex/index": { rows: [], tags: { roots: [], ancestryByRecord: emptyMap } },
    "furniture/index": { items: [], sets: [] },
    "creatures/index": { items: [], series: [] },
    "miscellaneous/index": { items: [], utilities: [] },
    "construction/index": { roads: [], decalGroups: [], lucaFruits: [] },
    "neighbors/index": { neighbors: [], galaxies: [] },
    "starsea/index": { regions: [], islets: [] },
    "handbook/activities": {
      gathering: [],
      hangouts: { matches: [], treasure: null },
      abilities: [],
    },
    "vignettes/index": [],
    "handbook/guide": projectLifeGuide(dataset.lifeGuide, imageIndex, videoInventory),
    "flowers/index": [],
    "hair-dyeing/index": {
      flowerCosts: [],
      colors: [],
      colorLabels: emptyMap,
      flowersById: emptyMap,
      groupsByColors: emptyMap,
    },
    "fertilizer/index": { blend: {}, index: {}, items: emptyMap },
    "market/crops": [],
  };
  const clothing = {
    items: [],
    outfits: [],
    appearances: [],
    neighborOutfit: [],
    toolSkins: [],
    viewCounts: {},
  };
  const plants = {
    rows: [],
    facets: [],
    viewCounts: { items: 0, series: 0, seeds: 0, stocks: 0 },
  };
  const dishes = {
    rows: [],
    viewCounts: { items: 0, series: 0, ingredients: 0 },
  };
  const ingredientTags = {
    tags: [],
    visibleIds: [],
    tagIdsByItemId: [],
    groupRootIds: { ingredientCategories: [], ingredientColors: [], ingredientQualities: [] },
  };
  viewData["plants/items"] = { ...plants, view: "items", series: [] };
  viewData["plants/series"] = { ...plants, view: "series" };
  viewData["plants/seeds"] = { ...plants, view: "seeds", series: [], products: [] };
  viewData["plants/stocks"] = { ...plants, view: "stocks" };
  viewData["dishes/items"] = {
    ...dishes,
    view: "items",
    facets: [],
    series: [],
    ingredientTags,
    ingredientCandidates: [],
  };
  viewData["dishes/series"] = { ...dishes, view: "series", facets: [] };
  viewData["dishes/ingredients"] = { ...dishes, view: "ingredients", ingredientTags };
  for (const kind of staticViewPaths) {
    if (kind.startsWith("clothing/")) viewData[kind] = clothing;
    if (kind.startsWith("shops/")) viewData[kind] = { currentShop: null, visibleShops: [] };
  }
  for (const { id, name } of dataset.catalog.items) {
    const record = { id, name };
    viewData[`omnidex/details/${id}`] = {
      id,
      entry: { ...record, category: "miscellaneous" },
      model: {
        category: "miscellaneous",
        detail: {},
        memberRelations: { groups: [], counterparts: [], sourceSeeds: [] },
      },
      overview: { memberships: [], otherTags: [], ingredientTags: [] },
    };
  }
  for (const neighbor of dataset.neighbors.neighbors) {
    viewData[`neighbors/details/${neighbor.id}`] = {
      id: neighbor.id,
      neighbor: { ...neighbor, bondLevels: [] },
      rewards: { keepsakes: [], exclusive: null },
      islets: [],
      vignettes: [],
    };
  }
  const files = [];
  const languages = new Map();
  for (const locale of websiteViewLocales) {
    const localized = { ...dataset, context: { ...dataset.context, locale } };
    const encode = createViewEncoder(imageIndex, locale);
    for (const kind of websiteViewPaths(dataset)) {
      const file = viewFile(locale, kind);
      const document = encode(kind, viewData[kind]);
      const bytes = Buffer.from(
        JSON.stringify(
          omnidexDetailId(kind) === null
            ? document
            : {
                formatVersion: document.formatVersion,
                locale,
                images: document.images,
                entries: [{ viewPath: kind, data: document.data }],
              },
        ),
      );
      await mkdir(path.dirname(path.join(directory, file)), { recursive: true });
      await writeFile(path.join(directory, file), bytes);
      files.push({ path: file, bytes: bytes.length, sha256: sha256(bytes) });
    }
    languages.set(locale, {
      dataset: await writeDocument(datasetFile(locale), localized),
      searchIndex: await writeDocument(searchIndexFile(locale), buildSearchIndex(localized)),
    });
  }
  const inventory = [
    ...new Map(
      imageIndex.images.map(({ sha256, width, height, bytes }) => [
        sha256,
        { sha256, width, height, bytes },
      ]),
    ).values(),
  ];
  const manifest: WebsiteResourceManifest = {
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
    datasetId,
    locale: "zh-CN",
    source: dataset.source,
    imageIndex: await writeDocument(WEBSITE_IMAGE_INDEX_FILE, imageIndex),
    languages: WebsiteResourceManifestSchema.shape.languages.parse(Object.fromEntries(languages)),
    views: {
      files,
      imageInventory: await writeDocument(WEBSITE_IMAGE_INVENTORY_FILE, inventory),
      videoInventory: await writeDocument(WEBSITE_VIDEO_INVENTORY_FILE, videoInventory),
    },
  };
  await writeDocument(WEBSITE_RESOURCE_MANIFEST_FILE, manifest);
  return manifest;
}
