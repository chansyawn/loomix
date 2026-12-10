import { z } from "zod";
import { hasCatalogItemDetail } from "../catalog/index.ts";
import type { Dataset } from "../dataset/index.ts";
import { ContextSchema, HashSchema, IdSchema } from "../common/identity.ts";
import type { ImageIndex } from "../assets/index.ts";

export const WEBSITE_VIEW_FORMAT = 1;
export const WEBSITE_IMAGE_INVENTORY_FILE = "image-inventory.json";
export const detailKinds = ["catalog", "neighbors", "starsea-islets", "vignettes"] as const;
export type DetailKind = (typeof detailKinds)[number];
export const listPaths = [
  "home/birthdays",
  "lists/catalog",
  "lists/furniture",
  "lists/creatures",
  "lists/miscellaneous",
  "lists/neighbors",
  "lists/starsea",
  "lists/vignettes",
  "lists/dress-up/items",
  "lists/dress-up/outfits",
  "lists/dress-up/appearances",
  "lists/dress-up/neighborOutfit",
  "lists/dress-up/toolSkins",
  "lists/plants/items",
  "lists/plants/series",
  "lists/plants/seeds",
  "lists/plants/harvestablePlants",
  "lists/dishes/items",
  "lists/dishes/series",
  "lists/dishes/ingredients",
  "shops/glennsGoods",
  "shops/loomixMart",
  "shops/neighborWardrobe",
  "shops/galacticBazaar",
  "shops/giftarium",
  "topics/flowers",
  "topics/hair-dyeing",
  "topics/fertilizer",
] as const;
export type ViewPath = (typeof listPaths)[number] | `details/${DetailKind}/${number}`;
const staticPaths = new Set<string>(listPaths);
const detailPath = /^details\/(catalog|neighbors|starsea-islets|vignettes)\/([1-9]\d*)$/;

export function detailId(value: string): number | null {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}

export function isViewPath(value: string): value is ViewPath {
  if (staticPaths.has(value)) return true;
  const id = detailPath.exec(value)?.[2];
  return id !== undefined && detailId(id) !== null;
}

export function viewFile(locale: Dataset["context"]["locale"], view: ViewPath): string {
  return `${locale}/${view}.json`;
}

export function isViewFile(file: string): boolean {
  const match = /^(zh-CN|en-US)\/(.+)\.json$/.exec(file);
  return match !== null && isViewPath(match[2]!);
}

export function websiteViewPaths(dataset: Dataset): ViewPath[] {
  const { catalog, neighbors, starsea, vignettes } = dataset;
  return [
    ...listPaths,
    ...catalog.items.filter(hasCatalogItemDetail).map(({ id }) => `details/catalog/${id}` as const),
    ...catalog.collections.map(({ id }) => `details/catalog/${id}` as const),
    ...neighbors.neighbors.map(({ id }) => `details/neighbors/${id}` as const),
    ...starsea.islets.map(({ id }) => `details/starsea-islets/${id}` as const),
    ...vignettes.templates.map(({ id }) => `details/vignettes/${id}` as const),
  ];
}

const image = z.strictObject({ sha256: HashSchema, width: IdSchema, height: IdSchema });
export const WebsiteImageInventorySchema = image.extend({ bytes: IdSchema }).array();
const list = z.custom<unknown[]>(Array.isArray);
const map = z.instanceof(Map);
const counts = z.record(z.string(), z.number().int().nonnegative());
const detailRecord = z.object({ id: IdSchema });
const namedRecord = detailRecord.extend({ name: z.string() });
const detailEntry = namedRecord.extend({ record: namedRecord });
const detailSchemas = {
  catalog: detailRecord.extend({
    record: detailEntry,
    model: z.object({ category: z.string(), detail: z.object({}), navigation: list }),
    overview: z.object({ memberships: list, hasUnconfirmedMembership: z.boolean() }),
  }),
  neighbors: detailRecord.extend({
    neighbor: namedRecord.extend({ friendshipLevels: list, stories: list }),
    islets: z.object({ islets: list, unconfirmedRegions: list }),
    vignettes: list,
  }),
  "starsea-islets": namedRecord.extend({
    illustrated: z.boolean(),
    regions: list,
    creatures: list.nullable(),
    specialties: list.nullable(),
  }),
  vignettes: namedRecord.extend({ requirements: list, unassignedItemRules: list }),
};
const dressUp = z.object({
  items: list,
  outfits: list,
  appearances: list,
  neighborOutfit: list,
  toolSkins: list,
  categoryIcons: map.optional(),
  partIcons: map,
  viewCounts: counts,
});
const plants = z.object({
  items: list,
  series: list,
  seeds: list,
  stocks: list,
  itemRefs: map,
  stageSeedsById: map,
  sourceTreesByItemId: map,
  categoryIcons: map.optional(),
  facets: list,
  viewCounts: counts,
});
const dishes = z.object({
  items: list,
  series: list,
  ingredients: z.object({ ingredientCandidatesByDishId: map }),
  viewCounts: counts,
});
const shop = z.object({
  data: z.object({ rows: map, purchaseCurrencies: map }).nullable(),
  shops: list,
});
const listSchemas = {
  "home/birthdays": list,
  "lists/catalog": z.object({
    rows: list,
    tags: z.object({ roots: list, ancestryByRecord: map }),
  }),
  "lists/furniture": z.object({
    items: list,
    sets: list,
    categoryIcons: map.optional(),
    typeIcons: map,
  }),
  "lists/creatures": z.object({
    items: list,
    series: list,
    categoryIcons: map.optional(),
    habitIcons: map,
  }),
  "lists/miscellaneous": z.object({ items: list, utilities: list }),
  "lists/neighbors": z.object({ neighbors: list, galaxies: list }),
  "lists/starsea": z.object({ regions: list, islets: list }),
  "lists/vignettes": list,
  "lists/dress-up/items": dressUp,
  "lists/dress-up/outfits": dressUp,
  "lists/dress-up/appearances": dressUp,
  "lists/dress-up/neighborOutfit": dressUp,
  "lists/dress-up/toolSkins": dressUp,
  "lists/plants/items": plants,
  "lists/plants/series": plants,
  "lists/plants/seeds": plants,
  "lists/plants/harvestablePlants": plants,
  "lists/dishes/items": dishes,
  "lists/dishes/series": dishes,
  "lists/dishes/ingredients": dishes.extend({
    ingredientBrowse: z.object({ itemsById: map, recipeCounts: map }),
  }),
  "shops/glennsGoods": shop,
  "shops/loomixMart": shop,
  "shops/neighborWardrobe": shop,
  "shops/galacticBazaar": shop,
  "shops/giftarium": shop,
  "topics/flowers": list,
  "topics/hair-dyeing": z.object({ colors: list, flowersById: map, groupsByColors: map }),
  "topics/fertilizer": z.object({ blend: z.object({}), index: z.object({}), items: map }),
} satisfies Record<(typeof listPaths)[number], z.ZodType>;
const viewDocument = z.strictObject({
  formatVersion: z.literal(WEBSITE_VIEW_FORMAT),
  locale: ContextSchema.shape.locale,
  kind: z.string().refine(isViewPath),
  images: image.array(),
  data: z.unknown(),
});
const assetPath = /^assets\/[a-f0-9]{64}\.webp$/;
type ImageFile = z.infer<typeof image>;

export function createViewEncoder(index: ImageIndex, locale: Dataset["context"]["locale"]) {
  const byPath = new Map(
    index.images.map(({ file, sha256, width, height }) => [file, { sha256, width, height }]),
  );
  return (kind: ViewPath, value: unknown) => {
    const images: ImageFile[] = [];
    const imagePositions = new Map<string, number>();
    const encoded = JSON.stringify(value, (_key, value: unknown) => {
      if (typeof value === "function") throw new Error(`网站资料包含函数：${kind}`);
      if (value instanceof Map) return { $map: [...value] };
      if (value instanceof Set) return { $set: [...value] };
      if (typeof value !== "string" || !assetPath.test(value)) return value;
      const info = byPath.get(value as `assets/${string}.webp`);
      if (!info) throw new Error(`网站资料引用了未生成的图片：${value}`);
      let index = imagePositions.get(value);
      if (index === undefined) {
        index = images.length;
        imagePositions.set(value, index);
        images.push(info);
      }
      return { $image: index };
    });
    const data: unknown = JSON.parse(encoded);
    return { formatVersion: WEBSITE_VIEW_FORMAT, locale, kind, images, data };
  };
}

export function decodeView(input: unknown, locale: Dataset["context"]["locale"], kind: ViewPath) {
  const document = viewDocument.parse(input);
  if (document.kind !== kind || document.locale !== locale)
    throw new Error(`网站资料的类型或语言不符：${kind}`);
  if (new Set(document.images.map(({ sha256 }) => sha256)).size !== document.images.length)
    throw new Error(`网站资料的图片表存在重复记录：${kind}`);
  const usedImages = new Set<number>();
  function restore(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(restore);
    if (!value || typeof value !== "object") return value;
    if ("$image" in value) {
      const position = value.$image;
      if (typeof position !== "number" || !Number.isInteger(position) || !document.images[position])
        throw new Error(`网站资料的图片引用无效：${kind}`);
      usedImages.add(position);
      return `assets/${document.images[position].sha256}.webp`;
    }
    if ("$map" in value) {
      if (!Array.isArray(value.$map)) throw new Error(`网站资料的映射无效：${kind}`);
      return new Map<unknown, unknown>(
        value.$map.map((entry: unknown) => {
          if (!Array.isArray(entry) || entry.length !== 2)
            throw new Error(`网站资料的映射项无效：${kind}`);
          return [restore(entry[0]), restore(entry[1])];
        }),
      );
    }
    if ("$set" in value) {
      if (!Array.isArray(value.$set)) throw new Error(`网站资料的集合无效：${kind}`);
      return new Set<unknown>(value.$set.map(restore));
    }
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, restore(entry)]));
  }
  const data = restore(document.data);
  if (usedImages.size !== document.images.length)
    throw new Error(`网站资料的图片表存在未引用记录：${kind}`);
  const path = detailPath.exec(kind);
  if (path) {
    const type = path[1] as DetailKind;
    const id = Number(path[2]);
    const entry = detailSchemas[type].parse(data);
    if (
      entry.id !== id ||
      ("record" in entry && (entry.record.id !== id || entry.record.record.id !== id)) ||
      ("neighbor" in entry && entry.neighbor.id !== id)
    )
      throw new Error(`网站详情的条目 ID 不符：${kind}`);
  } else {
    listSchemas[kind as (typeof listPaths)[number]].parse(data);
  }
  return { data, images: document.images };
}
