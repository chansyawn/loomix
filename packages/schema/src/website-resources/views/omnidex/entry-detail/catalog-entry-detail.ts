import type { ItemOf } from "@loomix/schema/catalog";
import type { CatalogEntryRow } from "../data/catalog.ts";
import type { CatalogDetailData } from "./data.ts";
import { furnitureDetail } from "../furniture/detail.ts";
import { dressUpDetail } from "../dress-up/detail.ts";
import { isToolSkin } from "../dress-up/tool-skin.ts";
import { creaturesDetail } from "../creatures/detail.ts";
import { plantsDetail } from "../plants/detail.ts";
import { dishesDetail } from "../dishes/detail.ts";
import { buildMiscellaneousDetail } from "../miscellaneous/detail.ts";
import { ingredientUsage } from "../ingredients/model.ts";
import { neighborOutfitDetail } from "../neighbor-outfit/detail.ts";
import { utilityPaymentUses } from "../miscellaneous/utility-uses.ts";

export function parseCatalogEntryId(value: string) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}

// 集合按成员种类进入对应图鉴的套组、套装或系列视图。
function detailKind(row: CatalogEntryRow) {
  const { record } = row;
  return "memberKind" in record
    ? ({ kind: record.memberKind, collection: true } as const)
    : ({ kind: record.kind, collection: false } as const);
}

export function catalogEntryDetail(data: CatalogDetailData, id: number) {
  const row = data.index.byId.get(id);
  if (!row) throw new Error(`Missing detail record ${id}`);
  return { ...categoryDetail(data, row), navigation: data.relatedNavigationFor(id) };
}

function categoryDetail(data: CatalogDetailData, row: CatalogEntryRow) {
  const { id } = row;
  const view = data.view;
  const { kind, collection } = detailKind(row);
  switch (kind) {
    case "furniture":
      return {
        category: "furniture" as const,
        detail: furnitureDetail(
          collection
            ? view.furniture
            : {
                ...view.furniture,
                ingredientItemsById: view.ingredientItemsById,
                sourceTreesByItemId: view.plants.sourceTreesByItemId,
              },
          collection ? "sets" : "items",
          id,
        ),
      };
    case "dressUp":
    case "appearance":
      return {
        category: "dressUp" as const,
        detail: dressUpDetail(
          view.dressUp,
          collection
            ? "outfits"
            : kind === "appearance"
              ? "appearances"
              : isToolSkin(row.record)
                ? "toolSkins"
                : "items",
          id,
        ),
      };
    case "neighborOutfit":
      return {
        category: "dressUp" as const,
        detail: neighborOutfitDetail(row as CatalogEntryRow & { record: ItemOf<"neighborOutfit"> }),
      };
    case "creature":
      return {
        category: "creatures" as const,
        detail: creaturesDetail(
          view.creatures,
          collection ? "series" : "items",
          id,
          collection ? null : ingredientUsage(data.ingredients, id),
        ),
      };
    case "plant":
    case "seed":
      return {
        category: "plants" as const,
        detail: plantsDetail(
          view.plants,
          collection ? "series" : kind === "seed" ? "seeds" : "items",
          id,
          kind === "plant" && !collection ? data.ingredients : null,
        ),
      };
    case "cropPlant":
    case "flowerPlant":
    case "growthStage":
      return {
        category: "plants" as const,
        detail: plantsDetail(view.plants, "harvestablePlants", id),
      };
    case "dish":
      return {
        category: "dishes" as const,
        detail: dishesDetail(
          {
            ...view.dishes,
            ingredientItemsById: view.ingredientItemsById,
            ingredientTagSource: view.ingredientTagSource,
          },
          collection ? "series" : "items",
          id,
        ),
      };
    case "material":
    case "utilityItem":
      return {
        category: "miscellaneous" as const,
        detail: buildMiscellaneousDetail(view, id, data.ingredients),
        payments:
          kind === "utilityItem"
            ? utilityPaymentUses(data.index.catalog, id, data.index.image)
            : null,
      };
  }
}
export type CatalogEntryDetail = ReturnType<typeof catalogEntryDetail>;
