import type { CatalogDetailData } from "./data";
import type { Dataset } from "@loomix/schema/dataset";
import { notFound } from "@tanstack/react-router";
import type { CatalogEntryRow } from "@/features/omnidex/data/catalog";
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
import { itemRecycleQuotes } from "@/features/shops/quotes";
import { catalogCardDetails } from "./card-data";
import { readWebsiteView } from "@/features/resources/views";

export function prepareCatalogEntry(entryId: string, request: typeof fetch = fetch) {
  const id = parseCatalogEntryId(entryId);
  if (id === null) throw notFound();
  const document = readWebsiteView<CatalogDetailDocument>(`details/catalog/${id}`, request);
  return {
    request: document.then(restoreCatalogEntry),
    imageAspect: document.then(
      ({ record }) => catalogDetailImageAspect(record.record),
      () => null,
    ),
  };
}

export function buildCatalogDetailDocument(data: CatalogDetailData, id: number, dataset: Dataset) {
  const row = data.index.byId.get(id);
  if (!row) throw notFound();
  const { record } = row;
  const model = catalogEntryDetail(data, id);
  const item = "kind" in record ? catalogItemDetails(dataset, data, model, record) : undefined;
  return {
    record: row,
    model,
    overview: entryOverview(data, row),
    ...item?.detail,
    id,
    owner: item?.owner,
    hairDyeing: item?.hairDyeing,
    related: item?.related,
  };
}

type CatalogDetailDocument = ReturnType<typeof buildCatalogDetailDocument>;
export type ItemRelationReaders = NonNullable<ReturnType<typeof restoreCatalogEntry>["relations"]>;

function restoreCatalogEntry({ owner, hairDyeing, related, ...detail }: CatalogDetailDocument) {
  return {
    ...detail,
    readOwner: owner === undefined ? undefined : () => Promise.resolve(owner),
    readHairDyeing: hairDyeing === undefined ? undefined : () => Promise.resolve(hairDyeing),
    relations: related && {
      gifts: () => Promise.resolve(related.gifts),
      islets: () => Promise.resolve(related.islets),
      vignettes: () => Promise.resolve(related.vignettes),
      fertilizer: () => Promise.resolve(related.fertilizer),
      flowerDyeing:
        related.flowerDyeing === undefined
          ? undefined
          : () => Promise.resolve(related.flowerDyeing!),
      utilityDyeing:
        related.utilityDyeing === undefined
          ? undefined
          : () => Promise.resolve(related.utilityDyeing!),
    },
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
    detail: {
      defaultReturnLocation: isToolSkin(record)
        ? ({ to: "/dress-up", search: { view: "toolSkins" } } as const)
        : undefined,
      quotes: data.view.purchaseQuotes.get(id),
      recycle: itemRecycleQuotes(recyclePrices, id, shops, items, data.index.image),
      ...catalogCardDetails(data, model),
      uses: catalogGameplayUses(data, id),
    },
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
