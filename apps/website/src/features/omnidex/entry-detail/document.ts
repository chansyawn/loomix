import type { RewardRelations } from "@/features/entry-relations/reward-index";
import type { OmnidexDetailData } from "./data";
import type { Dataset } from "@loomix/schema/dataset";
import { notFound } from "@tanstack/react-router";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { entryOverview } from "./entry-overview";
import { omnidexEntryDetail, type OmnidexEntryDetail } from "./model";
import { projectOutfitNeighbor } from "@/features/clothing/neighbor-outfit/detail";
import {
  omnidexGameplayUses,
  vignetteGameplayUses,
  type GameplayUse,
  type GameplayUseCategory,
} from "./gameplay-uses-model";
import { projectItemRelations } from "./item-relations";
import { hairstylePalette } from "@/features/clothing/hair-dyeing";
import { isToolSkin } from "@/features/clothing/tool-skin";
import { itemSellQuotes, type ShopSellQuote } from "@/features/shops/quotes";
import { omnidexCardDetails, type CardDetailsIndex } from "./card-data";
import type { IngredientSellPrices } from "@/features/dishes/ingredient-prices";

function detailEntry({
  id,
  name,
  description,
  rarity,
  category,
  record,
  themeSeasons,
}: OmnidexEntryRow) {
  return {
    id,
    name,
    ...(themeSeasons && { themeSeasons }),
    description,
    rarity,
    category,
    acquisitionHints: record.acquisitionHints,
    kind: "kind" in record ? record.kind : undefined,
    memberKind: "memberKind" in record ? record.memberKind : undefined,
    initiallyAvailable:
      ("kind" in record && record.kind === "appearance" && record.initiallyAvailable) || undefined,
    utilityItem: ("kind" in record && record.kind === "utilityItem") || undefined,
  };
}

export type OmnidexDetailDocument = {
  id: number;
  areaLoad?: AreaLoadDetail;
  entry: ReturnType<typeof detailEntry>;
  model: OmnidexEntryDetail;
  rewards?: RewardRelations;
  overview: ReturnType<typeof entryOverview>;
  defaultReturnLocation?:
    | { to: "/clothing"; search: { view: "toolSkins" } }
    | { to: "/construction"; search: { view: "roads" | "decalGroups" | "lucaFruits" } };
  quotes?: ShopPurchaseQuotes[];
  sell?: ShopSellQuote[];
  cardDetails?: CardDetailsIndex;
  ingredientPrices?: IngredientSellPrices;
  uses?: Record<GameplayUseCategory, GameplayUse[]>;
  owner?: ReturnType<typeof projectOutfitNeighbor>;
  hairDyeing?: ReturnType<typeof hairstylePalette>;
  itemRelations?: ReturnType<typeof projectItemRelations>;
};

export type AreaLoadDetail = {
  value: number;
  defaultLimit?: number;
  guidePageId?: number;
};

export function buildOmnidexDetailDocument(
  data: OmnidexDetailData,
  id: number,
  dataset: Dataset,
  rewards?: RewardRelations,
): OmnidexDetailDocument {
  const row = data.index.byId.get(id);
  if (!row) throw notFound();
  const { record } = row;
  const model = omnidexEntryDetail(data, id);
  return {
    id,
    entry: detailEntry(row),
    ...(rewards && { rewards }),
    model,
    overview: entryOverview(data, row),
    ...("kind" in record ? omnidexItemDetails(dataset, data, model, record) : undefined),
  };
}

function omnidexItemDetails(
  dataset: Dataset,
  data: OmnidexDetailData,
  model: OmnidexEntryDetail,
  record: Extract<OmnidexEntryRow["record"], { kind: string }>,
) {
  const { id } = record;
  const neighborId = record.kind === "neighborOutfit" ? record.neighborId : null;
  const { sellPrices, shops, items } = data.index.catalog;
  const load =
    model.category === "plants" && model.detail.kind === "item" && model.detail.stocks.length
      ? model.detail.sourceStockLoad
      : "areaLoad" in record
        ? record.areaLoad
        : null;
  return {
    areaLoad:
      load != null
        ? {
            value: load,
            defaultLimit: dataset.construction.areaLoad?.defaultLimit,
            guidePageId: dataset.lifeGuide.pages.find(
              (page) => page.categoryId === 7 && page.groupId === 16 && page.page === 1,
            )?.id,
          }
        : undefined,
    defaultReturnLocation:
      model.category === "construction"
        ? ({ to: "/construction", search: { view: model.detail.view } } as const)
        : isToolSkin(record)
          ? ({ to: "/clothing", search: { view: "toolSkins" } } as const)
          : undefined,
    quotes: data.view.purchaseQuotes.get(id),
    sell: itemSellQuotes(sellPrices, id, shops, items, data.index.image),
    ...omnidexCardDetails(data, model),
    uses: {
      ...omnidexGameplayUses(data, id),
      vignette: vignetteGameplayUses(data, record, dataset.vignettes),
    },
    owner:
      neighborId === null
        ? undefined
        : projectOutfitNeighbor(dataset.neighbors, neighborId, data.index.image),
    hairDyeing:
      record.kind === "appearance" && record.hairstyle === true
        ? hairstylePalette(dataset.hairDyeing, id, data.index.image, data.view.ingredientItemsById)
        : undefined,
    itemRelations: projectItemRelations(dataset, data, record),
  };
}
