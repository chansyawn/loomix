import { createImageResolver } from "@loomix/schema/assets";
import {
  dressUpViewPaths,
  shopSlugs,
  type SearchRecord,
  type ViewPath,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { projectBirthdays } from "@/features/events/birthdays";
import { projectNeighborList, toNeighborsView } from "@/features/neighbors/view";
import { neighborEncounterIslets, toStarseaDetail, toStarseaList } from "@/features/starsea/view";
import { neighborVignettes, toVignetteDetail, toVignetteList } from "@/features/vignettes/view";
import { createCatalogIndex } from "@/features/omnidex/data/catalog";
import { CATALOG_TAG_FILTER_POLICY } from "@/features/omnidex/data/tag-filter-policy";
import { createCatalogDetailData } from "@/features/omnidex/entry-detail/data";
import { buildCatalogDetailDocument } from "@/features/omnidex/entry-detail/entry-request";
import { projectCatalogBrowse } from "@/features/omnidex/browse/data";
import { buildShopData, selectShop } from "@/features/shops/data";
import { shopOrder } from "@/features/shops/location";
import { projectFlowerHybridization } from "@/features/tools/flowers/data";
import { buildHairDyeingData } from "@/features/tools/hair-dyeing/model";
import { projectFertilizerData } from "@/features/tools/fertilizer/data";
import { projectDressUpView } from "@/features/omnidex/dress-up/data";
import { projectPlantsView } from "@/features/omnidex/plants/data";
import { projectDishesBrowser, projectDishesView } from "@/features/omnidex/dishes/data";
import { verifyCatalogNavigation, verifyEncounterNavigation } from "./navigation";

export function* deriveWebsiteViews({
  dataset,
  imageIndex,
  searchIndex,
  publicFurnitureTypeIds,
  publicSlotIds,
  publicTagIds,
}: Pick<WebsiteResources, "dataset" | "imageIndex" | "searchIndex"> & {
  publicTagIds?: ReadonlySet<number>;
  publicFurnitureTypeIds?: ReadonlySet<number>;
  publicSlotIds?: ReadonlySet<number>;
}): Generator<[ViewPath, unknown]> {
  const { catalog, gameplayTags, neighbors, starsea, vignettes } = dataset;
  const index = createCatalogIndex(catalog, imageIndex, gameplayTags, {
    tagPolicy: CATALOG_TAG_FILTER_POLICY,
    publicTagIds,
  });
  const detail = createCatalogDetailData(index);
  const view = detail.view;
  const image = createImageResolver(imageIndex);
  const neighborView = toNeighborsView(
    neighbors,
    imageIndex,
    catalog,
    gameplayTags,
    index.indexes.icons.giftPreferences.byId,
    publicTagIds,
  );
  const isletView = toStarseaList(starsea, imageIndex);
  const vignetteView = toVignetteList(vignettes, imageIndex);

  yield ["home/birthdays", projectBirthdays(neighbors.neighbors, image)];
  yield ["lists/catalog", projectCatalogBrowse(index)];
  yield [
    "lists/furniture",
    { ...view.furniture, publicTypeIds: publicFurnitureTypeIds && [...publicFurnitureTypeIds] },
  ];
  yield ["lists/creatures", view.creatures];
  yield ["lists/miscellaneous", { items: view.miscellaneous, utilities: view.utilityItems }];
  yield ["lists/neighbors", projectNeighborList(neighborView)];
  yield ["lists/starsea", isletView];
  yield ["lists/vignettes", vignetteView];
  for (const key of ["items", "outfits", "appearances", "neighborOutfit", "toolSkins"] as const)
    yield [dressUpViewPaths[key], projectDressUpView(view.dressUp, key, publicSlotIds)];
  for (const key of ["items", "series", "seeds", "stocks"] as const)
    yield [`lists/plants/${key}`, projectPlantsView(view.plants, key)];
  const dishes = projectDishesBrowser(index.indexes);
  for (const key of ["items", "series", "ingredients"] as const)
    yield [`lists/dishes/${key}`, projectDishesView(dishes, key)];

  const catalogIds = new Set(index.rows.map(({ id }) => id));
  const searchCards = new Map<number, Extract<SearchRecord, { kind: "card" }>[]>();
  for (const row of searchIndex) {
    if (row.kind !== "card") continue;
    const id = row.targetId;
    if (!catalogIds.has(id)) throw new Error(`卡片搜索的目录详情不存在：${id}`);
    const cards = searchCards.get(id);
    if (cards) cards.push(row);
    else searchCards.set(id, [row]);
  }
  for (const { id } of index.rows) {
    const entry = buildCatalogDetailDocument(detail, id, dataset);
    verifyCatalogNavigation(id, entry.model, catalogIds, searchCards.get(id) ?? []);
    yield [`details/catalog/${id}`, entry];
  }
  const isletDetails = new Map(
    isletView.islets.map(({ id }) => {
      const entry = toStarseaDetail(id, starsea, imageIndex, catalog, neighbors);
      if (!entry) throw new Error(`星屿详情不存在：${id}`);
      return [id, entry] as const;
    }),
  );
  for (const neighbor of neighborView.neighbors) {
    const { id } = neighbor;
    const islets = neighborEncounterIslets(starsea, id, image);
    verifyEncounterNavigation(id, islets, isletDetails);
    yield [
      `details/neighbors/${id}`,
      {
        id,
        neighbor,
        islets,
        vignettes: neighborVignettes(vignettes, id, image),
      },
    ];
  }
  for (const [id, entry] of isletDetails) yield [`details/starsea-islets/${id}`, entry];
  for (const { id } of vignetteView)
    yield [
      `details/vignettes/${id}`,
      toVignetteDetail(id, { vignettes, imageIndex, catalog, gameplayTags, neighbors }),
    ];

  const shopViews = buildShopData(catalog, imageIndex);
  for (const id of shopOrder)
    yield [
      `shops/${shopSlugs[id]}`,
      { currentShop: selectShop(shopViews, id) ?? null, visibleShops: shopViews.visibleShops },
    ];
  yield ["tools/flowers", projectFlowerHybridization(catalog, imageIndex)];
  yield ["tools/hair-dyeing", buildHairDyeingData(dataset.hairDyeing, catalog, image)];
  yield ["tools/fertilizer", projectFertilizerData(dataset.fertilizerBlend, catalog, imageIndex)];
}
