import { notFound } from "@tanstack/react-router";
import type { ItemOf } from "@loomix/schema/catalog";
import type { CatalogEntryRow } from "../data/catalog";
import type { CatalogDetailData } from "./data";
import { furnitureDetail } from "../furniture/detail";
import { dressUpDetail } from "../dress-up/detail";
import { isToolSkin } from "../dress-up/tool-skin";
import { creaturesDetail } from "../creatures/detail";
import { plantsDetail } from "../plants/detail";
import { dishesDetail } from "../dishes/detail";
import { buildMiscellaneousDetail } from "../miscellaneous/detail";
import { ingredientUsage } from "../ingredients/model";
import { neighborOutfitDetail } from "../neighbor-outfit/detail";
import { utilityPaymentUses } from "../miscellaneous/utility-uses";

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
  if (!row) throw notFound();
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
