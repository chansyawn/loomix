import { notFound } from "@tanstack/react-router";
import type { ItemOf } from "@loomix/schema/catalog";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { OmnidexDetailData } from "./data";
import { furnitureDetail } from "@/features/furniture/detail";
import { clothingDetail } from "@/features/clothing/detail";
import { isToolSkin } from "@/features/clothing/tool-skin";
import { creaturesDetail } from "@/features/creatures/detail";
import { plantsDetail } from "@/features/plants/detail";
import { dishesDetail } from "@/features/dishes/detail";
import { buildMiscellaneousDetail } from "@/features/miscellaneous/detail";
import { neighborOutfitDetail } from "@/features/clothing/neighbor-outfit/detail";
import { utilityPaymentShops } from "@/features/miscellaneous/utility-uses";

// 集合按成员种类进入对应图鉴的套组、套装或系列视图。
function detailKind(row: OmnidexEntryRow) {
  const { record } = row;
  return "memberKind" in record
    ? ({ kind: record.memberKind, collection: true } as const)
    : ({ kind: record.kind, collection: false } as const);
}

export function omnidexEntryDetail(data: OmnidexDetailData, id: number) {
  const row = data.index.byId.get(id);
  if (!row) throw notFound();
  return { ...categoryDetail(data, row), memberRelations: data.memberRelations(row) };
}

function categoryDetail(data: OmnidexDetailData, row: OmnidexEntryRow) {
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
              },
          collection ? "sets" : "items",
          id,
        ),
      };
    case "clothing":
    case "appearance":
      return {
        category: "clothing" as const,
        detail: clothingDetail(
          view.clothing,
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
        category: "clothing" as const,
        detail: neighborOutfitDetail(row as OmnidexEntryRow & { record: ItemOf<"neighborOutfit"> }),
      };
    case "creature":
      return {
        category: "creatures" as const,
        detail: creaturesDetail(view.creatures, collection ? "series" : "items", id),
      };
    case "plant":
    case "seed":
      return {
        category: "plants" as const,
        detail: plantsDetail(
          view.plants,
          collection ? "series" : kind === "seed" ? "seeds" : "items",
          id,
        ),
      };
    case "cropPlant":
    case "flowerPlant":
    case "growthStage":
      return {
        category: "plants" as const,
        detail: plantsDetail(view.plants, "stocks", id),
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
    case "lucaFruit": {
      const fruit = data.construction?.lucaFruits.find((entry) => entry.id === id);
      if (!fruit) throw new Error(`找不到露卡果实 ${id}`);
      return {
        category: "construction" as const,
        detail: { record: fruit, view: "lucaFruits" as const },
      };
    }
    case "roadUnlock":
    case "decalGroupUnlock": {
      const viewName = kind === "roadUnlock" ? "roads" : "decalGroups";
      const pattern = data.construction?.[viewName].find((entry) => entry.unlockItemId === id);
      if (!pattern) throw new Error(`找不到解锁物品对应的建设样式：${id}`);
      return {
        category: "construction" as const,
        detail: {
          record: { id, name: row.name, image: row.image },
          view: pattern.view,
          decals: pattern.decals,
        },
      };
    }
    case "material":
    case "utilityItem": {
      const { record, sourceTrees } = buildMiscellaneousDetail(view, id);
      return {
        category: "miscellaneous" as const,
        detail: { record: { id, name: record.name, image: record.image }, sourceTrees },
        paymentShops: kind === "utilityItem" ? utilityPaymentShops(data.index.catalog, id) : [],
      };
    }
  }
}
export type OmnidexEntryDetail = ReturnType<typeof omnidexEntryDetail>;
