import type { ZodType } from "zod";
import { z } from "zod";
import type { StaticPage, DetailName, PageKey } from "../paths.ts";
import { parseDetailId } from "../paths.ts";
import { SearchIndexSchema } from "../search-index.ts";
import type { SearchRecord } from "../search-index.ts";
import { FlowerHybridizationRecipeSchema } from "../../catalog/items.ts";
import type { CatalogEntryRow } from "./omnidex/data/catalog.ts";
import type { ConceptImage } from "./omnidex/data/concept-images.ts";
import type { CatalogEntrySummary, IngredientItem } from "./omnidex/data/entry.ts";
import type { FurnitureData } from "./omnidex/furniture/data.ts";
import type { DressUpData } from "./omnidex/dress-up/data.ts";
import type { CreaturesData } from "./omnidex/creatures/data.ts";
import type { DishesBrowserData } from "./omnidex/dishes/data.ts";
import type { projectMiscellaneous } from "./omnidex/miscellaneous/data.ts";
import type { PlantsData, FlowerHybridizationSeries } from "./omnidex/plants/model.ts";
import type { IngredientTagSource } from "./omnidex/ingredients/tag-source.ts";
import type { IngredientsData } from "./omnidex/ingredients/model.ts";
import type { CatalogTagDocument } from "./omnidex/tags.ts";
import type { CatalogEntryDetail } from "./omnidex/entry-detail/catalog-entry-detail.ts";
import type { EntryOverview } from "./omnidex/entry-detail/entry-overview.ts";
import type {
  catalogGameplayUses,
  vignetteGameplayUses,
} from "./omnidex/entry-detail/gameplay-uses-model.ts";
import type { ShopPurchaseQuotes } from "./omnidex/data/purchase-quotes.ts";
import type { HairDyeingRegion } from "./omnidex/dress-up/hair-dyeing.ts";
import type { utilityDyeingUses } from "./omnidex/miscellaneous/utility-uses.ts";
import type { itemGiftPreferences, NeighborDetail } from "./neighbors/view.ts";
import type { neighborAvatar } from "./neighbors/portrait.ts";
import type {
  StarseaList,
  StarseaDetail,
  itemExplorationHints,
  neighborEncounterIslets,
} from "./starsea/view.ts";
import type {
  VignetteDetail,
  VignetteSummary,
  creatureVignettes,
  neighborVignettes,
} from "./vignettes/view.ts";
import type { DyeingToolDocument } from "./tools/hair-dyeing/model.ts";
import type { flowerDyeingUses } from "./tools/hair-dyeing/query.ts";

type NamedEntries = [string, ConceptImage | null][];
type Entries<Index> = Index extends ReadonlyMap<infer Key, infer Value> ? [Key, Value][] : never;
type IconDocuments<View, Keys extends keyof View> = Omit<View, Keys> & {
  [Key in Keys]?: NamedEntries;
};
type FurnitureList = Omit<IconDocuments<FurnitureData, "categoryIcons" | "typeIcons">, "items"> & {
  items: Omit<FurnitureData["items"][number], "inspoCards">[];
};
type PlantListSummary = Pick<
  PlantsData["series"][number]["summary"],
  "categories" | "galaxies" | "flowerColors" | "harvestCounts"
> & {
  seeds: Pick<PlantsData["seeds"][number], "id" | "name" | "image">[];
};
export type PlantItemSummary = Pick<
  PlantsData["items"][number],
  keyof CatalogEntrySummary | "category" | "originGalaxy" | "harvestCount" | "flowerColors"
> & { summary: PlantListSummary };
export type PlantSeriesSummary = Pick<
  PlantsData["series"][number],
  keyof CatalogEntrySummary | "seriesName" | "plantIds"
> & { summary: PlantListSummary };
export type PlantListView = Omit<
  PlantsData,
  "stageSeedsById" | "sourceTreesByItemId" | "items" | "series" | "stocks"
> & {
  items: PlantItemSummary[];
  series: PlantSeriesSummary[];
  stocks: (
    | (Omit<Extract<PlantsData["stocks"][number], { harvest: unknown }>, "harvest"> & {
        harvest: PlantItemSummary;
      })
    | Extract<PlantsData["stocks"][number], { stockCategory: "生长阶段" }>
  )[];
};
type PlantList = Omit<IconDocuments<PlantListView, "categoryIcons">, "itemRefs"> & {
  itemRefs: Entries<PlantsData["itemRefs"]>;
};
export type DishBrowserView = Omit<
  DishesBrowserData,
  "ingredientTagSource" | "ingredientItemsById" | "items"
> & {
  items: Omit<DishesBrowserData["items"][number], "slots" | "recipeItems">[];
};
type IngredientSourceDocument = Pick<IngredientTagSource, "tags" | "itemIds" | "groupRootIds"> & {
  visibleIds: number[];
  childrenByParentId: Entries<IngredientTagSource["childrenByParentId"]>;
  tagIdsByItemId: [number, number[]][];
};
type IngredientsDocument = {
  tagSource: IngredientSourceDocument;
  items: IngredientItem[];
  ingredientCandidatesByDishId: Entries<IngredientsData["ingredientCandidatesByDishId"]>;
  dishesByItemId: Entries<IngredientsData["dishesByItemId"]>;
};
type DishList = Omit<
  IconDocuments<DishBrowserView, "difficultyIcons" | "cookwareIcons" | "effectIcons">,
  "ingredients"
> & { ingredients: IngredientsDocument };
export type CatalogListRow = Omit<CatalogEntryRow, "record">;
export type CatalogListDocument = { rows: CatalogListRow[]; tags: CatalogTagDocument };
export type CatalogHeader = CatalogListRow & {
  record: { acquisitionHints: string[] | null } & (
    | Pick<Extract<CatalogEntryRow["record"], { kind: string }>, "kind">
    | Pick<Extract<CatalogEntryRow["record"], { memberKind: string }>, "memberKind">
  );
};
export type NeighborListRow = Pick<
  NeighborDetail,
  "id" | "name" | "stars" | "galaxies" | "portrait"
>;
export type NeighborList = { neighbors: NeighborListRow[]; galaxies: string[] };
export type Birthday = ReturnType<typeof neighborAvatar> & { month: number; day: number };
export type CatalogRelations = {
  gifts: ReturnType<typeof itemGiftPreferences>;
  islets: ReturnType<typeof itemExplorationHints>;
  vignettes: {
    placements: ReturnType<typeof vignetteGameplayUses>;
    related: ReturnType<typeof creatureVignettes>;
  };
  flowerDyeing?: ReturnType<typeof flowerDyeingUses>;
  utilityDyeing?: ReturnType<typeof utilityDyeingUses>;
};
export type CatalogDetailDocument = {
  record: CatalogHeader;
  model: CatalogEntryDetail;
  overview: EntryOverview;
  owner?: ReturnType<typeof neighborAvatar> | null;
  quotes?: ShopPurchaseQuotes[];
  uses?: ReturnType<typeof catalogGameplayUses>;
  relations?: CatalogRelations;
  hairDyeing?: HairDyeingRegion[];
  toolSkin?: true;
};
export type NeighborDetailDocument = {
  neighbor: NeighborDetail;
  islets: ReturnType<typeof neighborEncounterIslets>;
  vignettes: ReturnType<typeof neighborVignettes>;
};

export interface StaticDocuments {
  "lists/catalog": CatalogListDocument;
  "lists/furniture": FurnitureList;
  "lists/dress-up": IconDocuments<DressUpData, "categoryIcons" | "partIcons">;
  "lists/creatures": IconDocuments<CreaturesData, "categoryIcons" | "habitIcons">;
  "lists/plants": PlantList;
  "lists/dishes": DishList;
  "lists/miscellaneous": ReturnType<typeof projectMiscellaneous>;
  "lists/neighbors": NeighborList;
  "lists/starsea": StarseaList;
  "lists/vignettes": VignetteSummary[];
  "tools/flowers": FlowerHybridizationSeries[];
  "tools/hair-dyeing": DyeingToolDocument;
  "home/birthdays": Birthday[];
  "search-index": SearchRecord[];
}

export interface DetailDocuments {
  catalog: CatalogDetailDocument;
  neighbors: NeighborDetailDocument;
  islets: StarseaDetail;
  vignettes: VignetteDetail;
}

export type PageData<Key extends PageKey> = Key extends StaticPage
  ? StaticDocuments[Key]
  : Key extends `details/${infer Name extends DetailName}/${number}`
    ? DetailDocuments[Name]
    : never;

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const entry = z.looseObject({ id, name: z.string().min(1) });
const rows = entry.array();
const list = z.looseObject({ items: rows });
const plantSummary = z.object({
  categories: z.string().array(),
  galaxies: z.string().array(),
  flowerColors: z.string().array(),
  harvestCounts: z.number().array(),
  seeds: rows,
});
const plant = entry.extend({ summary: plantSummary });
const region = entry.extend({ galaxyName: z.string() });
const dyeGroup = entry.extend({
  color: z.string(),
  swatches: z.array(z.object({ id, color: z.string() })),
});
const dyeResult = z.object({
  group: dyeGroup.nullable(),
  count: z.number(),
  qualities: z.number().array(),
});

const staticSchemas = {
  "lists/catalog": z.looseObject({
    rows,
    tags: z.object({
      roots: z.array(z.object({ value: z.string(), label: z.string() })),
      knownIds: id.array(),
      ancestry: z.array(z.tuple([id, z.string().array()])),
    }),
  }),
  "lists/furniture": list.extend({ sets: rows }),
  "lists/dress-up": list.extend({
    outfits: rows,
    neighborOutfit: rows,
    toolSkins: rows,
    appearances: rows,
  }),
  "lists/creatures": list.extend({ series: rows }),
  "lists/plants": list.extend({
    items: plant.array(),
    series: plant.array(),
    seeds: rows,
    stocks: z
      .discriminatedUnion("stockCategory", [
        entry.extend({ stockCategory: z.enum(["作物株", "花株"]), harvest: plant }),
        entry.extend({ stockCategory: z.literal("生长阶段") }),
      ])
      .array(),
    itemRefs: z.array(z.tuple([id, entry])),
  }),
  "lists/dishes": list.extend({
    series: rows,
    ingredients: z.object({
      items: rows,
      tagSource: z.object({
        tags: rows,
        itemIds: id.array(),
        visibleIds: id.array(),
        groupRootIds: z.record(z.string(), id.array()),
        childrenByParentId: z.array(z.tuple([id, id.array()])),
        tagIdsByItemId: z.array(z.tuple([id, id.array()])),
      }),
      ingredientCandidatesByDishId: z.array(z.tuple([id, id.array()])),
      dishesByItemId: z.array(
        z.tuple([
          id,
          z.array(
            z.object({
              dish: entry,
              conditions: z.array(z.object({ position: z.number(), label: z.string() })),
            }),
          ),
        ]),
      ),
    }),
  }),
  "lists/miscellaneous": list.extend({ utilities: rows }),
  "lists/neighbors": z.looseObject({ neighbors: rows, galaxies: z.string().array() }),
  "lists/starsea": z.looseObject({
    regions: region.array(),
    islets: entry.extend({ illustrated: z.boolean(), regions: region.array() }).array(),
  }),
  "lists/vignettes": rows,
  "tools/flowers": z
    .looseObject({
      id,
      name: z.string(),
      members: rows,
      recipes: FlowerHybridizationRecipeSchema.array(),
    })
    .array(),
  "tools/hair-dyeing": z.looseObject({
    colors: z.string().array(),
    flowers: entry.extend({ tag: z.string(), quality: z.number().nullable() }).array(),
    families: z.array(
      z.looseObject({
        id: id.nullable(),
        name: z.string(),
        flowersByColor: z.array(z.tuple([z.string(), id.array()])),
      }),
    ),
    counts: z.array(z.tuple([z.string(), z.number()])),
    countsByQuality: z.array(z.tuple([z.number(), z.array(z.tuple([z.string(), z.number()]))])),
    qualities: z.number().array(),
    single: dyeResult.extend({ kind: z.literal("single"), tag: z.string() }).array(),
    matrix: dyeResult
      .extend({
        kind: z.literal("pair"),
        first: z.string(),
        second: z.string(),
      })
      .array()
      .array(),
    targets: dyeGroup.array(),
  }),
  "home/birthdays": entry
    .extend({ month: z.number().int().min(1).max(12), day: z.number().int().min(1).max(31) })
    .array(),
  "search-index": SearchIndexSchema,
} satisfies Record<StaticPage, ZodType>;

const detailSchemas = {
  catalog: z.looseObject({
    record: entry.extend({ record: z.object({ acquisitionHints: z.string().array().nullable() }) }),
    model: z.object({
      category: z.enum(["furniture", "dressUp", "creatures", "plants", "dishes", "miscellaneous"]),
      detail: z.object({ record: entry }),
      navigation: z.array(z.object({ key: z.string(), label: z.string(), entries: rows })),
    }),
    overview: z.object({
      tagGroups: z.array(z.object({})),
      detailTags: z.object({}),
      filterTags: z.array(z.object({})),
      memberships: rows,
      ingredientTags: rows,
      hasUnconfirmedMembership: z.boolean(),
    }),
    owner: entry.nullable().optional(),
    relations: z
      .object({
        islets: rows,
        gifts: z.array(z.object({ neighbors: rows })),
        vignettes: z.object({ related: rows, placements: z.array(z.object({})) }),
      })
      .optional(),
  }),
  neighbors: z.looseObject({
    neighbor: entry.extend({
      stories: z.array(z.object({})),
      preferences: z.array(
        z.object({
          items: entry.extend({ recordId: id.nullable() }).array(),
          tags: rows,
        }),
      ),
      friendshipLevels: z.array(z.object({})),
    }),
    islets: z.object({ islets: rows, unconfirmedRegions: z.string().array() }),
    vignettes: rows,
  }),
  islets: entry.extend({
    regions: region.extend({ encounterAnchor: z.string(), neighbors: rows }).array(),
    creatures: rows.nullable(),
    specialties: rows.nullable(),
    illustrated: z.boolean(),
  }),
  vignettes: entry.extend({
    requirements: z.array(z.object({})),
    taskPlacementHints: z.string().array(),
    neighbor: entry.nullable(),
    creature: entry.nullable(),
  }),
} satisfies Record<DetailName, ZodType>;

export function parsePage<Key extends PageKey>(key: Key, value: unknown): PageData<Key> {
  if (key.startsWith("details/")) {
    const [, name, rawId] = key.split("/");
    const actualId =
      name === "catalog"
        ? detailSchemas.catalog.parse(value).record.id
        : name === "neighbors"
          ? detailSchemas.neighbors.parse(value).neighbor.id
          : detailSchemas[name as "islets" | "vignettes"].parse(value).id;
    if (actualId !== parseDetailId(rawId!)) throw new Error(`Page identity mismatch: ${key}`);
  } else {
    staticSchemas[key as StaticPage].parse(value);
  }
  return value as PageData<Key>;
}

export function packIngredients({
  tagSource,
  itemsById,
  ingredientCandidatesByDishId,
  dishesByItemId,
}: IngredientsData): IngredientsDocument {
  return {
    tagSource: {
      tags: tagSource.tags,
      itemIds: tagSource.itemIds,
      groupRootIds: tagSource.groupRootIds,
      visibleIds: [...tagSource.visibleIds],
      childrenByParentId: [...tagSource.childrenByParentId],
      tagIdsByItemId: [...tagSource.tagIdsByItemId].map(([id, ids]) => [id, [...ids]]),
    },
    items: [...itemsById.values()],
    ingredientCandidatesByDishId: [...ingredientCandidatesByDishId],
    dishesByItemId: [...dishesByItemId],
  };
}

export function openIngredients({
  tagSource,
  items,
  ingredientCandidatesByDishId,
  dishesByItemId,
}: IngredientsDocument): IngredientsData {
  return {
    tagSource: {
      ...tagSource,
      byId: new Map(tagSource.tags.map((tag) => [tag.id, tag])),
      visibleIds: new Set(tagSource.visibleIds),
      childrenByParentId: new Map(tagSource.childrenByParentId),
      tagIdsByItemId: new Map(tagSource.tagIdsByItemId.map(([id, ids]) => [id, new Set(ids)])),
    },
    itemsById: new Map(items.map((item) => [item.id, item])),
    ingredientCandidatesByDishId: new Map(ingredientCandidatesByDishId),
    dishesByItemId: new Map(dishesByItemId),
  };
}
