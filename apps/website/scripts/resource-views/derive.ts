import { createImageResolver } from "@loomix/schema/assets";
import {
  clothingViewPaths,
  projectLifeGuide,
  shopSlugs,
  type SearchRecord,
  type ViewPath,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { indexSeasons } from "@/features/seasons/relations";
import { indexRewards } from "@/features/entry-relations/reward-index";
import { projectBirthdays } from "@/features/neighbors/birthdays";
import { projectMarketCrops } from "@/features/market/catalog";
import { neighborAliases, neighborAvatar } from "@/features/neighbors/portrait";
import { projectNeighborList, toNeighborsView } from "@/features/neighbors/view";
import { neighborEncounterIslets, toIsletDetail, toStarseaList } from "@/features/starsea/view";
import { neighborVignettes, toVignetteDetail, toVignetteList } from "@/features/vignettes/view";
import { createOmnidexIndex } from "@/features/omnidex/data/omnidex";
import { createOmnidexDetailData } from "@/features/omnidex/entry-detail/data";
import { buildOmnidexDetailDocument } from "@/features/omnidex/entry-detail/document";
import { projectOmnidexBrowse } from "@/features/omnidex/browse/data";
import { buildShopData, selectShop } from "@/features/shops/data";
import { shopOrder } from "@/features/shops/location";
import { buildHairDyeingData } from "@/features/hair-dyeing/model";
import { projectFertilizerData, withFertilizerDescriptions } from "@/features/fertilizer/data";
import { projectClothingView } from "@/features/clothing/data";
import { projectFurnitureList } from "@/features/furniture/data";
import { projectPlantsView } from "@/features/plants/data";
import { projectConstruction, withDecalCovers } from "@/features/construction/data";
import { projectDishesBrowser, projectDishesView } from "@/features/dishes/data";
import { verifyOmnidexNavigation, verifyEncounterNavigation } from "./navigation";

export { overwriteServerAsyncLocalStorage } from "@/paraglide/runtime.js";

export function* deriveWebsiteViews({
  dataset,
  imageIndex,
  videoInventory,
  searchIndex,
  publicFurnitureTypeIds,
  publicSlotIds,
  publicTagIds,
}: Pick<WebsiteResources, "dataset" | "imageIndex" | "videoInventory" | "searchIndex"> & {
  publicTagIds?: ReadonlySet<number>;
  publicFurnitureTypeIds?: ReadonlySet<number>;
  publicSlotIds?: ReadonlySet<number>;
}): Generator<[ViewPath, unknown]> {
  const { gameplayTags, neighbors, starsea, vignettes } = dataset;
  const catalog = withDecalCovers(
    withFertilizerDescriptions(dataset.catalog, dataset.fertilizerBlend),
    dataset.construction.decalGroups,
  );
  const image = createImageResolver(imageIndex);
  const seasons = indexSeasons(dataset, image);
  const index = createOmnidexIndex(catalog, imageIndex, gameplayTags, {
    publicTagIds,
    seasons: seasons.entries,
  });
  const construction = projectConstruction(dataset.construction, index);
  const detail = createOmnidexDetailData(index, dataset.hairDyeing, construction);
  const view = detail.view;
  const neighborView = toNeighborsView(
    neighbors,
    imageIndex,
    catalog,
    gameplayTags,
    index.indexes.icons.giftPreferences.byId,
    publicTagIds,
    seasons.neighbors,
  );
  const isletView = toStarseaList(
    starsea,
    imageIndex,
    catalog,
    neighbors,
    index.tagIndex,
    seasons.regions,
  );
  const vignetteView = toVignetteList(vignettes, imageIndex);

  const houses = new Map(
    searchIndex.flatMap((row) =>
      row.kind === "blueprint" ? [[row.id, row.neighborId] as const] : [],
    ),
  );
  const rewards = indexRewards(dataset, index, seasons, houses);
  yield ["seasons/index", rewards.seasons];
  yield ["omnidex/rewards", rewards.rewards];
  yield ["home/birthdays", projectBirthdays(neighbors.neighbors, image)];
  yield ["market/crops", projectMarketCrops(catalog, image)];
  yield ["omnidex/index", projectOmnidexBrowse(index, houses)];
  yield [
    "furniture/index",
    {
      ...projectFurnitureList(view.furniture),
      publicTypeIds: publicFurnitureTypeIds && [...publicFurnitureTypeIds],
    },
  ];
  yield ["creatures/index", view.creatures];
  yield ["construction/index", construction];
  yield ["miscellaneous/index", { items: view.miscellaneous, utilities: view.utilityItems }];
  yield ["neighbors/index", projectNeighborList(neighborView)];
  yield ["starsea/index", isletView];
  yield [
    "handbook/activities",
    {
      gathering: detail.gathering.groups,
      hangouts: detail.hangouts.rewards,
      abilities: neighbors.neighbors
        .filter(({ abilities }) => abilities.length)
        .map((neighbor) => ({
          ...neighborAvatar(neighbor, image),
          ...neighborAliases(neighbor),
          abilities: neighbor.abilities,
        })),
    },
  ];
  yield ["vignettes/index", vignetteView];
  for (const key of ["items", "outfits", "appearances", "neighborOutfit", "toolSkins"] as const)
    yield [clothingViewPaths[key], projectClothingView(view.clothing, key, publicSlotIds)];
  for (const key of ["items", "series", "seeds", "stocks"] as const)
    yield [`plants/${key}`, projectPlantsView(view.plants, key)];
  const dishes = projectDishesBrowser(index.indexes);
  for (const key of ["items", "series", "ingredients"] as const)
    yield [`dishes/${key}`, projectDishesView(dishes, key)];

  const omnidexIds = new Set(index.rows.map(({ id }) => id));
  const searchCards = new Map<number, Extract<SearchRecord, { kind: "card" }>[]>();
  for (const row of searchIndex) {
    if (row.kind !== "card") continue;
    const id = row.targetId;
    if (!omnidexIds.has(id)) throw new Error(`卡片搜索的目录详情不存在：${id}`);
    const cards = searchCards.get(id);
    if (cards) cards.push(row);
    else searchCards.set(id, [row]);
  }
  for (const { id } of index.rows) {
    const entry = buildOmnidexDetailDocument(detail, id, dataset, rewards.byEntry.get(id));
    verifyOmnidexNavigation(id, entry.model, omnidexIds, searchCards.get(id) ?? []);
    yield [`omnidex/details/${id}`, entry];
  }
  const isletDetails = new Map(
    isletView.islets.map(({ id }) => {
      const entry = toIsletDetail(
        id,
        starsea,
        imageIndex,
        catalog,
        neighbors,
        index.tagIndex,
        seasons.regions,
      );
      if (!entry) throw new Error(`星屿详情不存在：${id}`);
      return [id, entry] as const;
    }),
  );
  for (const neighbor of neighborView.neighbors) {
    const { id } = neighbor;
    const islets = neighborEncounterIslets(starsea, id, image);
    verifyEncounterNavigation(id, islets, isletDetails);
    yield [
      `neighbors/details/${id}`,
      {
        id,
        neighbor,
        rewards: rewards.byNeighbor.get(id),
        islets,
        vignettes: neighborVignettes(vignettes, id, image),
      },
    ];
  }
  for (const [id, entry] of isletDetails) yield [`islets/details/${id}`, entry];
  for (const { id } of vignetteView)
    yield [
      `vignettes/details/${id}`,
      toVignetteDetail(id, { vignettes, imageIndex, catalog, gameplayTags, neighbors }),
    ];

  const shopViews = buildShopData(
    catalog,
    imageIndex,
    index.indexes.tagIndex,
    houses,
    seasons.entries,
  );
  for (const id of shopOrder)
    yield [
      `shops/${shopSlugs[id]}`,
      { currentShop: selectShop(shopViews, id) ?? null, visibleShops: shopViews.visibleShops },
    ];
  yield ["flowers/index", view.plants.breeding];
  yield [
    "hair-dyeing/index",
    buildHairDyeingData(dataset.hairDyeing, catalog, image, index.indexes.tagIndex),
  ];
  yield ["handbook/guide", projectLifeGuide(dataset.lifeGuide, imageIndex, videoInventory)];
  yield ["fertilizer/index", projectFertilizerData(dataset.fertilizerBlend, catalog, imageIndex)];
}
