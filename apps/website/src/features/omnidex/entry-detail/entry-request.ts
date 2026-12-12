import type { OmnidexDetailData } from "./data";
import type { Dataset } from "@loomix/schema/dataset";
import { notFound } from "@tanstack/react-router";
import type { OmnidexEntryRow } from "@/features/omnidex/data/omnidex";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { entryOverview } from "@/features/omnidex/entry-detail/entry-overview";
import {
  parseOmnidexEntryId,
  omnidexEntryDetail,
  type OmnidexEntryDetail,
} from "@/features/omnidex/entry-detail/omnidex-entry-detail";
import { omnidexDetailImageAspect } from "@/features/omnidex/category";
import { projectOutfitNeighbor } from "@/features/clothing/neighbor-outfit/detail";
import { omnidexGameplayUses } from "@/features/omnidex/entry-detail/gameplay-uses-model";
import { projectItemRelations } from "@/features/omnidex/entry-detail/item-relations";
import { hairstylePalette } from "@/features/clothing/hair-dyeing";
import { isToolSkin } from "@/features/clothing/tool-skin";
import { itemSellQuotes, type ShopSellQuote } from "@/features/shops/quotes";
import { omnidexCardDetails, type CardDetailsIndex } from "./card-data";
import type { IngredientSellPrices } from "@/features/dishes/ingredient-prices";
import { readWebsiteView } from "@/features/resources/views";

function detailEntry({ id, name, description, rarity, category, record }: OmnidexEntryRow) {
  return {
    id,
    name,
    description,
    rarity,
    category,
    acquisitionHints: record.acquisitionHints,
    memberKind: "memberKind" in record ? record.memberKind : undefined,
    initiallyAvailable:
      ("kind" in record && record.kind === "appearance" && record.initiallyAvailable) || undefined,
    utilityItem: ("kind" in record && record.kind === "utilityItem") || undefined,
  };
}

export type OmnidexDetailDocument = {
  id: number;
  entry: ReturnType<typeof detailEntry>;
  model: OmnidexEntryDetail;
  overview: ReturnType<typeof entryOverview>;
  defaultReturnLocation?: { to: "/clothing"; search: { view: "toolSkins" } };
  quotes?: ShopPurchaseQuotes[];
  sell?: ShopSellQuote[];
  cardDetails?: CardDetailsIndex;
  ingredientPrices?: IngredientSellPrices;
  uses?: ReturnType<typeof omnidexGameplayUses>;
  owner?: ReturnType<typeof projectOutfitNeighbor>;
  hairDyeing?: ReturnType<typeof hairstylePalette>;
  related?: ReturnType<typeof projectItemRelations>;
};

export function prepareOmnidexEntry(entryId: string, request: typeof fetch = fetch) {
  const id = parseOmnidexEntryId(entryId);
  if (id === null) throw notFound();
  const document = readWebsiteView<OmnidexDetailDocument>(`omnidex/details/${id}`, request);
  return {
    request: document,
    imageAspect: document.then(
      ({ entry }) => omnidexDetailImageAspect(entry),
      () => null,
    ),
  };
}

export function buildOmnidexDetailDocument(
  data: OmnidexDetailData,
  id: number,
  dataset: Dataset,
): OmnidexDetailDocument {
  const row = data.index.byId.get(id);
  if (!row) throw notFound();
  const { record } = row;
  const model = omnidexEntryDetail(data, id);
  return {
    id,
    entry: detailEntry(row),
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
  return {
    defaultReturnLocation: isToolSkin(record)
      ? ({ to: "/clothing", search: { view: "toolSkins" } } as const)
      : undefined,
    quotes: data.view.purchaseQuotes.get(id),
    sell: itemSellQuotes(sellPrices, id, shops, items, data.index.image),
    ...omnidexCardDetails(data, model),
    uses: omnidexGameplayUses(data, id),
    owner:
      neighborId === null
        ? undefined
        : projectOutfitNeighbor(dataset.neighbors, neighborId, data.index.image),
    hairDyeing:
      record.kind === "appearance" && record.hairstyle === true
        ? hairstylePalette(dataset.hairDyeing, id, data.index.image, data.view.ingredientItemsById)
        : undefined,
    related: projectItemRelations(dataset, data, record),
  };
}
