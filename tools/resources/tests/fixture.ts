import { emptyConceptIcons } from "@loomix/schema/assets";
import { context, material, source } from "../../../packages/schema/tests/fixture.ts";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { emptyDataset } from "@loomix/schema/dataset";
import type { Dataset } from "@loomix/schema/dataset";
import type { ImageIndex } from "@loomix/schema/assets";
import {
  createViewEncoder,
  documentPath,
  staticViewPaths,
  viewFile,
  websiteViewPaths,
  WEBSITE_VIEW_FORMAT_VERSION,
  WEBSITE_IMAGE_INVENTORY_FILE,
  buildSearchIndex,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WebsiteResourceDocumentTypeSchema,
} from "@loomix/schema/website-resources";
import { sha256 } from "../src/release.ts";
export const webp = Buffer.from(
  "UklGRuYAAABXRUJQVlA4WAoAAAAQAAAA/wAA/wAAQUxQSBIAAAABB1DAiAgAKNL//xTR/9T//gNWUDggrgAAADARAJ0BKgABAAE+bTaZSaQjIqEgKACADYlpbuF2sR7cAAAWlsnIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32ych77ZOQ99snIe+2TkPfbJyHvtk5D32rAAP7/XGb//ztbDEFS//+tt383sqAAAAAAAAAAAA==",
  "base64",
);
export const imageKey = `assets/${sha256(webp)}.webp`;
export const remoteImageKey = `images/${sha256(webp)}.webp`;

export { context, source };
export function emptyWebsiteResources() {
  return {
    dataset: emptyDataset(context, source),
    imageIndex: { conceptIcons: emptyConceptIcons(), images: [] } as ImageIndex,
  };
}
export async function writeDocuments(directory: string, dataset: Dataset, imageIndex: ImageIndex) {
  const documents = {
    "search-index": buildSearchIndex(dataset),
    "gameplay-tags": dataset.gameplayTags,
    catalog: dataset.catalog,
    neighbors: dataset.neighbors,
    starsea: dataset.starsea,
    vignettes: dataset.vignettes,
    "hair-dyeing": dataset.hairDyeing,
    "fertilizer-blend": dataset.fertilizerBlend,
    "image-index": imageIndex,
  };
  const files = [];
  for (const kind of WebsiteResourceDocumentTypeSchema.options) {
    const file = documentPath(kind, context.locale);
    const bytes = Buffer.from(JSON.stringify(documents[kind]));
    await mkdir(path.dirname(path.join(directory, file)), { recursive: true });
    await writeFile(path.join(directory, file), bytes);
    files.push({ kind, path: file, sha256: sha256(bytes), bytes: bytes.length });
  }
  const manifest = { ...dataset.context, source: dataset.source, files };
  await writeFile(path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE), JSON.stringify(manifest));
  return manifest;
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

export async function writeDerivedFixture(directory: string, imageCount = 0) {
  const fixture = await writeFixture(directory, imageCount);
  const { dataset, imageIndex, manifest } = fixture;
  const encode = createViewEncoder(imageIndex, manifest.locale);
  const emptyMap = new Map();
  const viewData: Record<string, unknown> = {
    "home/birthdays": [],
    "lists/catalog": { rows: [], tags: { roots: [], ancestryByRecord: emptyMap } },
    "lists/furniture": { items: [], sets: [], typeIcons: emptyMap },
    "lists/creatures": { items: [], series: [], habitIcons: emptyMap },
    "lists/miscellaneous": { items: [], utilities: [] },
    "lists/neighbors": { neighbors: [], galaxies: [] },
    "lists/starsea": { regions: [], islets: [] },
    "lists/vignettes": [],
    "tools/flowers": [],
    "tools/hair-dyeing": { colors: [], flowersById: emptyMap, groupsByColors: emptyMap },
    "tools/fertilizer": { blend: {}, index: {}, items: emptyMap },
  };
  const dressUp = {
    items: [],
    outfits: [],
    appearances: [],
    neighborOutfit: [],
    toolSkins: [],
    partIcons: emptyMap,
    viewCounts: {},
  };
  const plants = {
    items: [],
    series: [],
    seeds: [],
    stocks: [],
    itemRefs: emptyMap,
    stageSeedsById: emptyMap,
    sourceTreesByItemId: emptyMap,
    facets: [],
    viewCounts: {},
  };
  const dishes = {
    items: [],
    series: [],
    ingredients: { ingredientCandidatesByDishId: emptyMap },
    viewCounts: {},
    ingredientBrowse: { itemsById: emptyMap, recipeCounts: emptyMap },
  };
  for (const kind of staticViewPaths) {
    if (kind.startsWith("lists/dress-up/")) viewData[kind] = dressUp;
    if (kind.startsWith("lists/plants/")) viewData[kind] = plants;
    if (kind.startsWith("lists/dishes/")) viewData[kind] = dishes;
    if (kind.startsWith("shops/")) viewData[kind] = { currentShop: null, visibleShops: [] };
  }
  for (const [index, { id, name }] of dataset.catalog.items.entries()) {
    const record = { id, name };
    viewData[`details/catalog/${id}`] = {
      id,
      entry: { ...record, record },
      model: { category: "miscellaneous", detail: {}, navigation: [] },
      overview: { memberships: [], hasUnconfirmedMembership: false },
      image: imageIndex.images[index].file,
    };
  }
  const files = [];
  for (const kind of websiteViewPaths(dataset)) {
    const file = viewFile(manifest.locale, kind);
    const bytes = Buffer.from(JSON.stringify(encode(kind, viewData[kind])));
    await mkdir(path.dirname(path.join(directory, file)), { recursive: true });
    await writeFile(path.join(directory, file), bytes);
    files.push({ path: file, bytes: bytes.length, sha256: sha256(bytes) });
  }
  const inventory = Buffer.from(
    JSON.stringify(
      imageIndex.images.map(({ sha256, width, height, bytes }) => ({
        sha256,
        width,
        height,
        bytes,
      })),
    ),
  );
  await writeFile(path.join(directory, WEBSITE_IMAGE_INVENTORY_FILE), inventory);
  const views = {
    formatVersion: WEBSITE_VIEW_FORMAT_VERSION,
    files,
    imageInventory: { bytes: inventory.length, sha256: sha256(inventory) },
  };
  const fullManifest = { ...manifest, views };
  await writeFile(
    path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE),
    JSON.stringify(fullManifest),
  );
  return { ...fixture, manifest: fullManifest };
}
