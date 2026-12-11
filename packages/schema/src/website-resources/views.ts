import { z } from "zod";
import { hasCatalogItemDetail, RecyclePriceSchema, ShopIdSchema } from "../catalog/index.ts";
import type { ShopId } from "../catalog/index.ts";
import type { Dataset } from "../dataset/index.ts";
import { ContextSchema, HashSchema, IdSchema } from "../common/identity.ts";
import type { ImageIndex } from "../assets/index.ts";

export const WEBSITE_RESOURCE_FORMAT_VERSION = 49;
// 已发布的 f48 仍可作为网站构建的资源来源。
export const WebsiteResourceFormatVersionSchema = z.union([
  z.literal(48),
  z.literal(WEBSITE_RESOURCE_FORMAT_VERSION),
]);
export const WEBSITE_IMAGE_INVENTORY_FILE = "image-inventory.json";
export const detailKinds = ["catalog", "neighbors", "starsea-islets", "vignettes"] as const;
export type DetailKind = (typeof detailKinds)[number];
export const dressUpViewPaths = {
  items: "lists/dress-up/items",
  outfits: "lists/dress-up/outfits",
  appearances: "lists/dress-up/appearances",
  neighborOutfit: "lists/dress-up/neighbor-outfits",
  toolSkins: "lists/dress-up/tool-skins",
} as const;
export const shopSlugs = {
  glennsGoods: "glenns-goods",
  loomixMart: "loomix-mart",
  neighborWardrobe: "neighbor-wardrobe",
  galacticBazaar: "galactic-bazaar",
  giftarium: "giftarium",
} as const satisfies Record<ShopId, string>;

export const staticViewPaths = [
  "home/birthdays",
  "lists/catalog",
  "lists/furniture",
  "lists/creatures",
  "lists/miscellaneous",
  "lists/neighbors",
  "lists/starsea",
  "lists/vignettes",
  ...Object.values(dressUpViewPaths),
  "lists/plants/items",
  "lists/plants/series",
  "lists/plants/seeds",
  "lists/plants/stocks",
  "lists/dishes/items",
  "lists/dishes/series",
  "lists/dishes/ingredients",
  ...Object.values(shopSlugs).map((slug) => `shops/${slug}` as const),
  "tools/flowers",
  "tools/hair-dyeing",
  "tools/fertilizer",
] as const;
export type ViewPath = (typeof staticViewPaths)[number] | `details/${DetailKind}/${number}`;
const staticPaths = new Set<string>(staticViewPaths);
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
    ...staticViewPaths,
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
const priceRange = z.strictObject({
  min: z.number().int().nonnegative(),
  max: z.number().int().nonnegative(),
});
const ingredientPrices = z
  .strictObject({
    shop: z.strictObject({ id: ShopIdSchema, name: z.string() }),
    currencies: z.array(z.strictObject({ name: z.string(), image: z.string().nullable() })).min(1),
    byItem: z.record(
      z.string().refine((id) => detailId(id) !== null),
      z.strictObject({
        currencyIndex: z.number().int().nonnegative(),
        price: z.union([
          RecyclePriceSchema.shape.price,
          z.strictObject({
            kind: z.literal("ingredients"),
            estimate: priceRange.extend({ slots: priceRange.array() }),
          }),
        ]),
      }),
    ),
  })
  .refine(
    ({ currencies, byItem }) =>
      Object.values(byItem).every(({ currencyIndex }) => currencyIndex < currencies.length),
    "食材回收报价引用了未知货币",
  );
const detailSchemas = {
  catalog: detailRecord.extend({
    entry: detailEntry,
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
const catalogWithCompactPrices = detailSchemas.catalog.extend({
  ingredientPrices: ingredientPrices.optional(),
});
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
  currentShop: z.object({ rowsByItemId: map, purchaseCurrencies: map }).nullable(),
  visibleShops: list,
});
const staticViewSchemas = {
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
  [dressUpViewPaths.items]: dressUp,
  [dressUpViewPaths.outfits]: dressUp,
  [dressUpViewPaths.appearances]: dressUp,
  [dressUpViewPaths.neighborOutfit]: dressUp,
  [dressUpViewPaths.toolSkins]: dressUp,
  "lists/plants/items": plants,
  "lists/plants/series": plants,
  "lists/plants/seeds": plants,
  "lists/plants/stocks": plants,
  "lists/dishes/items": dishes,
  "lists/dishes/series": dishes,
  "lists/dishes/ingredients": dishes.extend({
    ingredientBrowse: z.object({ itemsById: map, recipeCounts: map }),
  }),
  "shops/glenns-goods": shop,
  "shops/loomix-mart": shop,
  "shops/neighbor-wardrobe": shop,
  "shops/galactic-bazaar": shop,
  "shops/giftarium": shop,
  "tools/flowers": list,
  "tools/hair-dyeing": z.object({ colors: list, flowersById: map, groupsByColors: map }),
  "tools/fertilizer": z.object({ blend: z.object({}), index: z.object({}), items: map }),
} satisfies Record<(typeof staticViewPaths)[number], z.ZodType>;
const viewDocument = z.strictObject({
  formatVersion: WebsiteResourceFormatVersionSchema,
  locale: ContextSchema.shape.locale,
  viewPath: z.string().refine(isViewPath),
  images: image.array(),
  data: z.unknown(),
});
const assetPath = /^assets\/[a-f0-9]{64}\.webp$/;
type ImageFile = z.infer<typeof image>;

export function createViewEncoder(index: ImageIndex, locale: Dataset["context"]["locale"]) {
  const byPath = new Map(
    index.images.map(({ file, sha256, width, height }) => [file, { sha256, width, height }]),
  );
  return (viewPath: ViewPath, value: unknown) => {
    const images: ImageFile[] = [];
    const imagePositions = new Map<string, number>();
    const encoded = JSON.stringify(value, (_key, value: unknown) => {
      if (typeof value === "function") throw new Error(`网站资料包含函数：${viewPath}`);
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
    return { formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION, locale, viewPath, images, data };
  };
}

export function decodeView(
  input: unknown,
  { locale, formatVersion }: { locale: Dataset["context"]["locale"]; formatVersion: number },
  viewPath: ViewPath,
) {
  const document = viewDocument.parse(input);
  if (document.formatVersion !== formatVersion)
    throw new Error(`网站资料的格式版本不符：${viewPath}`);
  if (document.viewPath !== viewPath || document.locale !== locale)
    throw new Error(`网站资料的路径或语言不符：${viewPath}`);
  if (new Set(document.images.map(({ sha256 }) => sha256)).size !== document.images.length)
    throw new Error(`网站资料的图片表存在重复记录：${viewPath}`);
  const usedImages = new Set<number>();
  function restore(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(restore);
    if (!value || typeof value !== "object") return value;
    if ("$image" in value) {
      const position = value.$image;
      if (typeof position !== "number" || !Number.isInteger(position) || !document.images[position])
        throw new Error(`网站资料的图片引用无效：${viewPath}`);
      usedImages.add(position);
      return `assets/${document.images[position].sha256}.webp`;
    }
    if ("$map" in value) {
      if (!Array.isArray(value.$map)) throw new Error(`网站资料的映射无效：${viewPath}`);
      return new Map<unknown, unknown>(
        value.$map.map((entry: unknown) => {
          if (!Array.isArray(entry) || entry.length !== 2)
            throw new Error(`网站资料的映射项无效：${viewPath}`);
          return [restore(entry[0]), restore(entry[1])];
        }),
      );
    }
    if ("$set" in value) {
      if (!Array.isArray(value.$set)) throw new Error(`网站资料的集合无效：${viewPath}`);
      return new Set<unknown>(value.$set.map(restore));
    }
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, restore(entry)]));
  }
  const data = restore(document.data);
  if (usedImages.size !== document.images.length)
    throw new Error(`网站资料的图片表存在未引用记录：${viewPath}`);
  const path = detailPath.exec(viewPath);
  if (path) {
    const type = path[1] as DetailKind;
    const id = Number(path[2]);
    const schema =
      type === "catalog" && formatVersion >= 49 ? catalogWithCompactPrices : detailSchemas[type];
    const entry = schema.parse(data);
    if (
      entry.id !== id ||
      ("entry" in entry && (entry.entry.id !== id || entry.entry.record.id !== id)) ||
      ("neighbor" in entry && entry.neighbor.id !== id)
    )
      throw new Error(`网站详情的条目 ID 不符：${viewPath}`);
  } else {
    staticViewSchemas[viewPath as (typeof staticViewPaths)[number]].parse(data);
  }
  return { data, images: document.images };
}
