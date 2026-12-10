import { createCatalogDetailData, type CatalogDetailData } from "./data";
import { notFound } from "@tanstack/react-router";
import { parseCatalog } from "@loomix/schema/catalog";
import { loadCatalogIndex } from "@/features/omnidex/data/load-catalog";
import type { CatalogEntryRow } from "@/features/omnidex/data/catalog";
import { entryOverview } from "@/features/omnidex/entry-detail/entry-overview";
import {
  parseCatalogEntryId,
  catalogEntryDetail,
  type CatalogEntryDetail,
} from "@/features/omnidex/entry-detail/catalog-entry-detail";
import { catalogDetailImageAspect } from "@/features/omnidex/category";
import { createResourceReader } from "@/features/resources/reader";
import { readOutfitNeighbor } from "@/features/omnidex/neighbor-outfit/detail";
import { catalogGameplayUses } from "@/features/omnidex/entry-detail/gameplay-uses-model";
import { itemRelationReaders } from "@/features/omnidex/entry-detail/item-relations";
import { hairstylePalette, readHairDyeingData } from "@/features/omnidex/dress-up/hair-dyeing";
import { isToolSkin } from "@/features/omnidex/dress-up/tool-skin";
import { itemRecycleQuotes } from "@/features/shops/quotes";
import { catalogCardDetails } from "./card-data";
import { readWebsiteView, websiteViews } from "@/features/resources/views";

export function prepareCatalogEntry(entryId: string) {
  const id = parseCatalogEntryId(entryId);
  if (id === null) throw notFound();
  if (websiteViews) {
    const document = readWebsiteView<CatalogDetailDocument>(`details/catalog/${id}`);
    return {
      request: document.then(restoreCatalogEntry),
      imageAspect: document.then(
        ({ record }) => catalogDetailImageAspect(record.record),
        () => null,
      ),
    };
  }
  const load = createResourceReader();
  const catalogDocument = load("catalog", parseCatalog);
  const imageAspect = catalogDocument.then(
    ({ items, collections }) => {
      const entry =
        items.find((item) => item.id === id) ??
        collections.find((collection) => collection.id === id);
      return entry ? catalogDetailImageAspect(entry) : null;
    },
    () => null,
  );
  const request = loadCatalogIndex(load, catalogDocument).then((index) =>
    projectCatalogEntry(createCatalogDetailData(index), id, load),
  );
  return { request, imageAspect };
}

export function projectCatalogEntry(
  data: CatalogDetailData,
  id: number,
  load: ReturnType<typeof createResourceReader>,
) {
  const row = data.index.byId.get(id);
  if (!row) throw notFound();
  const { record } = row;
  const model = catalogEntryDetail(data, id);
  return {
    record: row,
    model,
    overview: entryOverview(data, row),
    ...("kind" in record && catalogItemDetails(load, data, model, record)),
  };
}

export async function buildCatalogDetailDocument(entry: ReturnType<typeof projectCatalogEntry>) {
  const { readOwner, readHairDyeing, relations, ...detail } = entry;
  const [owner, hairDyeing, gifts, islets, vignettes, flowerDyeing, fertilizer, utilityDyeing] =
    await Promise.all([
      readOwner?.(),
      readHairDyeing?.(),
      relations?.gifts(),
      relations?.islets(),
      relations?.vignettes(),
      relations?.flowerDyeing?.(),
      relations?.fertilizer(),
      relations?.utilityDyeing?.(),
    ]);
  return {
    ...detail,
    id: entry.record.id,
    owner,
    hairDyeing,
    ...(gifts !== undefined &&
    islets !== undefined &&
    vignettes !== undefined &&
    fertilizer !== undefined
      ? { related: { gifts, islets, vignettes, flowerDyeing, fertilizer, utilityDyeing } }
      : {}),
  };
}

type CatalogDetailDocument = Awaited<ReturnType<typeof buildCatalogDetailDocument>>;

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
  load: ReturnType<typeof createResourceReader>,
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
    readOwner:
      neighborId === null
        ? undefined
        : () => readOutfitNeighbor(load, neighborId, data.index.image),
    quotes: data.view.purchaseQuotes.get(id),
    recycle: itemRecycleQuotes(recyclePrices, id, shops, items, data.index.image),
    ...catalogCardDetails(data, model),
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
