import { createCatalogDetailData } from "./data";
import { notFound } from "@tanstack/react-router";
import { parseCatalog } from "@loomix/schema/catalog";
import { loadCatalogIndex } from "@/features/omnidex/data/load-catalog";
import { entryOverview } from "@/features/omnidex/entry-detail/entry-overview";
import {
  parseCatalogEntryId,
  catalogEntryDetail,
} from "@/features/omnidex/entry-detail/catalog-entry-detail";
import { catalogDetailImageAspect } from "@/features/omnidex/category";
import { createResourceReader } from "@/features/resources/reader";
import { readOutfitNeighbor } from "@/features/omnidex/neighbor-outfit/detail";
import { catalogGameplayUses } from "@/features/omnidex/entry-detail/gameplay-uses-model";
import { itemRelationReaders } from "@/features/omnidex/entry-detail/item-relations";
import { hairstylePalette, readHairDyeingData } from "@/features/omnidex/dress-up/hair-dyeing";
import { isToolSkin } from "@/features/omnidex/dress-up/tool-skin";
import { itemRecycleQuotes } from "@/features/shops/quotes";
import { catalogCardPrices } from "./card-price-data";

function catalogEntryRequest(entryId: string) {
  const id = parseCatalogEntryId(entryId);
  if (id === null) throw notFound();
  const load = createResourceReader();
  return { id, load, catalogDocument: load("catalog", parseCatalog) };
}

export function prepareCatalogEntry(entryId: string) {
  const request = catalogEntryRequest(entryId);
  const { id, catalogDocument } = request;
  const imageAspect = catalogDocument.then(
    ({ items, collections }) => {
      const entry =
        items.find((item) => item.id === id) ??
        collections.find((collection) => collection.id === id);
      return entry ? catalogDetailImageAspect(entry) : null;
    },
    () => null,
  );
  return { request, imageAspect };
}

export async function loadCatalogEntry({
  id,
  load,
  catalogDocument,
}: ReturnType<typeof catalogEntryRequest>) {
  const data = createCatalogDetailData(await loadCatalogIndex(load, catalogDocument));
  const row = data.index.byId.get(id);
  if (!row) throw notFound();
  const { record } = row;
  const neighborId =
    "kind" in record && record.kind === "neighborOutfit" ? record.neighborId : null;
  const model = catalogEntryDetail(data, id);
  const overview = entryOverview(data, row);
  if (!("kind" in record)) return { record: row, model, overview };
  const { recyclePrices, shops, items } = data.index.catalog;
  return {
    record: row,
    model,
    overview,
    defaultReturnLocation: isToolSkin(record)
      ? ({ to: "/dress-up", search: { view: "toolSkins" } } as const)
      : undefined,
    readOwner:
      neighborId === null
        ? undefined
        : () => readOutfitNeighbor(load, neighborId, data.index.image),
    quotes: data.view.purchaseQuotes.get(id),
    recycle: itemRecycleQuotes(recyclePrices, id, shops, items, data.index.image),
    cardPrices: catalogCardPrices(data, model),
    uses: catalogGameplayUses(data, id),
    relations: itemRelationReaders(load, data, record),
    readHairDyeing:
      record.kind === "appearance" && record.category === "发型"
        ? async () =>
            hairstylePalette(
              await readHairDyeingData(load),
              id,
              data.index.image,
              data.view.ingredientItemsById,
            )
        : undefined,
  };
}
