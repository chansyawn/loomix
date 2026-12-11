import type { CatalogDetailData } from "./data";
import type { Dataset } from "@loomix/schema/dataset";
import { notFound } from "@tanstack/react-router";
import type { CatalogEntryRow } from "@/features/omnidex/data/catalog";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { entryOverview } from "@/features/omnidex/entry-detail/entry-overview";
import {
  parseCatalogEntryId,
  catalogEntryDetail,
  type CatalogEntryDetail,
} from "@/features/omnidex/entry-detail/catalog-entry-detail";
import { catalogDetailImageAspect } from "@/features/omnidex/category";
import { projectOutfitNeighbor } from "@/features/omnidex/neighbor-outfit/detail";
import { catalogGameplayUses } from "@/features/omnidex/entry-detail/gameplay-uses-model";
import { projectItemRelations } from "@/features/omnidex/entry-detail/item-relations";
import { hairstylePalette } from "@/features/omnidex/dress-up/hair-dyeing";
import { isToolSkin } from "@/features/omnidex/dress-up/tool-skin";
import { itemRecycleQuotes, type ShopRecycleQuote } from "@/features/shops/quotes";
import { catalogCardDetails, type CardDetailsIndex } from "./card-data";
import {
  compactIngredientRecyclePrices,
  type IngredientRecyclePrices,
  type IngredientRecycleQuotes,
} from "../dishes/ingredient-prices";
import { readWebsiteView } from "@/features/resources/views";

export type CatalogDetailDocument = {
  id: number;
  entry: CatalogEntryRow;
  model: CatalogEntryDetail;
  overview: ReturnType<typeof entryOverview>;
  defaultReturnLocation?: { to: "/dress-up"; search: { view: "toolSkins" } };
  quotes?: ShopPurchaseQuotes[];
  recycle?: ShopRecycleQuote[];
  cardDetails?: CardDetailsIndex;
  ingredientPrices?: IngredientRecyclePrices;
  uses?: ReturnType<typeof catalogGameplayUses>;
  owner?: ReturnType<typeof projectOutfitNeighbor>;
  hairDyeing?: ReturnType<typeof hairstylePalette>;
  related?: ReturnType<typeof projectItemRelations>;
};

type CatalogDetailInput = Omit<CatalogDetailDocument, "ingredientPrices"> & {
  ingredientPrices?: IngredientRecyclePrices | IngredientRecycleQuotes;
};

export function prepareCatalogEntry(entryId: string, request: typeof fetch = fetch) {
  const id = parseCatalogEntryId(entryId);
  if (id === null) throw notFound();
  const document = readWebsiteView<CatalogDetailInput>(`details/catalog/${id}`, request);
  return {
    request: document.then(({ ingredientPrices, ...detail }): CatalogDetailDocument => ({
      ...detail,
      ingredientPrices:
        ingredientPrices && "byItem" in ingredientPrices
          ? ingredientPrices
          : compactIngredientRecyclePrices(ingredientPrices ?? {}),
    })),
    imageAspect: document.then(
      ({ entry }) => catalogDetailImageAspect(entry.record),
      () => null,
    ),
  };
}

export function buildCatalogDetailDocument(
  data: CatalogDetailData,
  id: number,
  dataset: Dataset,
): CatalogDetailDocument {
  const row = data.index.byId.get(id);
  if (!row) throw notFound();
  const { record } = row;
  const model = catalogEntryDetail(data, id);
  return {
    id,
    entry: row,
    model,
    overview: entryOverview(data, row),
    ...("kind" in record ? catalogItemDetails(dataset, data, model, record) : undefined),
  };
}

function catalogItemDetails(
  dataset: Dataset,
  data: CatalogDetailData,
  model: CatalogEntryDetail,
  record: Extract<CatalogEntryRow["record"], { kind: string }>,
) {
  const { id } = record;
  const neighborId = record.kind === "neighborOutfit" ? record.neighborId : null;
  const { recyclePrices, shops, items } = data.index.catalog;
  return {
    defaultReturnLocation: isToolSkin(record)
      ? ({ to: "/dress-up", search: { view: "toolSkins" } } as const)
      : undefined,
    quotes: data.view.purchaseQuotes.get(id),
    recycle: itemRecycleQuotes(recyclePrices, id, shops, items, data.index.image),
    ...catalogCardDetails(data, model),
    uses: catalogGameplayUses(data, id),
    owner:
      neighborId === null
        ? undefined
        : projectOutfitNeighbor(dataset.neighbors, neighborId, data.index.image),
    hairDyeing:
      record.kind === "appearance" && record.category === "发型"
        ? hairstylePalette(dataset.hairDyeing, id, data.index.image, data.view.ingredientItemsById)
        : undefined,
    related: projectItemRelations(dataset, data, record),
  };
}
