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
import { itemRecycleQuotes, type ShopRecycleQuote } from "@/features/shops/quotes";
import { omnidexCardDetails, type CardDetailsIndex } from "./card-data";
import type { IngredientRecyclePrices } from "@/features/dishes/ingredient-prices";
import { readWebsiteView } from "@/features/resources/views";

export type OmnidexDetailDocument = {
  id: number;
  entry: OmnidexEntryRow;
  model: OmnidexEntryDetail;
  overview: ReturnType<typeof entryOverview>;
  defaultReturnLocation?: { to: "/clothing"; search: { view: "toolSkins" } };
  quotes?: ShopPurchaseQuotes[];
  recycle?: ShopRecycleQuote[];
  cardDetails?: CardDetailsIndex;
  ingredientPrices?: IngredientRecyclePrices;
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
      ({ entry }) => omnidexDetailImageAspect(entry.record),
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
    entry: row,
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
  const { recyclePrices, shops, items } = data.index.catalog;
  return {
    defaultReturnLocation: isToolSkin(record)
      ? ({ to: "/clothing", search: { view: "toolSkins" } } as const)
      : undefined,
    quotes: data.view.purchaseQuotes.get(id),
    recycle: itemRecycleQuotes(recyclePrices, id, shops, items, data.index.image),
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
