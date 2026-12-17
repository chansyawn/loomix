import { emptyConceptIcons } from "@loomix/schema/assets";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Starsea } from "@loomix/schema/starsea";
import { expect, test } from "vite-plus/test";
import { addFixtureRecords, catalogFixture } from "@/features/omnidex/data/fixture";
import { neighborFixture } from "@/features/neighbors/fixture";
import { filterIslets, regionContents } from "./query";
import { starseaSearchDefaults } from "./search";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import {
  levelProbabilities,
  itemExplorationHints,
  neighborEncounterIslets,
  toIsletDetail,
  toStarseaList,
} from "./view";

const illustration = { assetId: "islet", variant: "illustration" } as const;
const icon = { assetId: "radar", variant: "icon" } as const;
const neighbors = neighborFixture().database;
const imageIndex: ImageIndex = {
  conceptIcons: emptyConceptIcons(),
  images: [illustration, icon].map((ref) => {
    const sha256 = (ref === illustration ? "a" : "b").repeat(64);
    return { ...ref, file: `assets/${sha256}.webp`, sha256, bytes: 1, width: 10, height: 10 };
  }),
};

function starseaFixture(): Starsea {
  return {
    regions: [
      {
        id: 1,
        name: "禾夏H83区",
        galaxyName: "禾夏",
        unlockTip: null,
        map: null,
        stationImage: null,
        explorationIsletIds: [125, 24],
        encounters: [
          { neighborId: 1, candidateIsletIds: [79, 125] },
          { neighborId: 2, candidateIsletIds: [79, 76] },
          { neighborId: 3, candidateIsletIds: null },
          { neighborId: 4, candidateIsletIds: [] },
        ],
      },
      {
        id: 2,
        name: "沐雪季·禾夏H84区",
        galaxyName: "禾夏",
        unlockTip: null,
        map: null,
        stationImage: null,
        explorationIsletIds: [24],
        encounters: [{ neighborId: 1, candidateIsletIds: [79] }],
      },
    ],
    islets: [24, 76, 79, 125, 999].map((id) => ({
      id,
      name: `星屿 ${id}`,
      iconStyleId: 1,
      requiredDistinctVisits: null,
      levelWeights: [100],
      illustration: id === 125 ? illustration : null,
      displayedCreatureIds: id === 125 ? [12, 11] : null,
      displayedSpecialtyIds: id === 125 ? [] : null,
    })),
    iconStyles: [{ id: 1, name: "水域", icon }],
  };
}

test("区域概览使用车站插画，保留无候选星屿的友邻并跨区域去重", () => {
  const starsea = starseaFixture();
  starsea.regions[0].stationImage = illustration;
  const list = toStarseaList(starsea, imageIndex, catalogFixture().catalog, neighbors);
  expect(list.regions[0].stationImage).toBe(imageIndex.images[0].file);
  expect(regionContents(list, list.regions[0]).neighbors.map(({ id }) => id)).toEqual([1, 2, 3, 4]);
  expect(regionContents(list, list.regions[1]).neighbors.map(({ id }) => id)).toEqual([1]);
  expect(regionContents(list).neighbors.map(({ id }) => id)).toEqual([1, 2, 3, 4]);
  expect(regionContents(list, list.regions[0]).relatedIslets("neighbors", 3)).toEqual([]);
  expect(regionContents(list, list.regions[1]).relatedIslets("neighbors", 2)).toEqual([]);
  expect(
    regionContents(list)
      .relatedIslets("neighbors", 1)
      .map(({ id }) => id),
  ).toEqual([125, 79]);
});

test("区域地图保留完整底图尺寸和点位，缺少资源时拒绝打包", () => {
  const starsea = starseaFixture();
  const map = {
    background: illustration,
    stationIcon: icon,
    gateIcon: icon,
    station: { x: 0.4, y: 0.5 },
    gates: [{ x: 0.1, y: 0.9, targetRegionId: 2 }],
    islets: [
      { id: 125, x: 0.3, y: 0.1 },
      { id: 24, x: 0.2, y: 0.6 },
    ],
  };
  starsea.regions[0].map = map;
  const project = (images: ImageIndex["images"]) =>
    toStarseaList(starsea, { ...imageIndex, images }, catalogFixture().catalog, neighbors);
  const list = project(imageIndex.images);
  expect(regionContents(list, list.regions[0]).adjacent).toEqual([list.regions[1]]);
  expect(list.regions[0].map).toEqual({
    ...map,
    background: imageIndex.images[0].file,
    width: 10,
    height: 10,
    stationIcon: imageIndex.images[1].file,
    gateIcon: imageIndex.images[1].file,
  });
  expect(() => project([])).toThrow("缺少地图图片");
});

test("探索提示反查保留各区域探索方式、生物和特产角色，并排除无区域归属的星屿", () => {
  const starsea = starseaFixture();
  for (const islet of starsea.islets) {
    if ([125, 79, 999].includes(islet.id)) islet.displayedSpecialtyIds = [12];
  }
  starsea.regions[1]!.encounters[0]!.candidateIsletIds!.push(125);
  const image = createImageResolver(imageIndex);
  expect(itemExplorationHints(starsea, 12, image)).toMatchObject([
    {
      id: 125,
      creature: true,
      specialty: true,
      regions: [
        { name: "禾夏H83区", exploration: true, encounter: true },
        { name: "沐雪季·禾夏H84区", exploration: false, encounter: true },
      ],
    },
    {
      id: 79,
      creature: false,
      specialty: true,
      regions: [
        { exploration: false, encounter: true },
        { exploration: false, encounter: true },
      ],
    },
  ]);
  expect(itemExplorationHints(starsea, 99, image)).toEqual([]);
});

test("星屿图片依次使用插画、雷达图标和占位", () => {
  const starsea = starseaFixture();
  expect(
    toStarseaList(starsea, imageIndex, catalogFixture().catalog, neighbors).islets[0],
  ).toMatchObject({
    image: imageIndex.images[0].file,
    illustrated: true,
  });
  expect(
    toStarseaList(
      starsea,
      { conceptIcons: emptyConceptIcons(), images: [imageIndex.images[1]] },
      catalogFixture().catalog,
      neighbors,
    ).islets[0],
  ).toMatchObject({
    image: imageIndex.images[1].file,
    illustrated: false,
  });
  expect(
    toStarseaList(
      starsea,
      { conceptIcons: emptyConceptIcons(), images: [] },
      catalogFixture().catalog,
      neighbors,
    ).islets[0].image,
  ).toBeNull();
});

test("友邻回链合并明确的候选星屿，保留各自区域并区分未知与空候选", () => {
  const starsea = starseaFixture();
  const related = (id: number) =>
    neighborEncounterIslets(starsea, id, createImageResolver(imageIndex));
  expect(related(1).islets).toMatchObject([
    { id: 125, regions: ["禾夏H83区"] },
    { id: 79, regions: ["禾夏H83区", "沐雪季·禾夏H84区"] },
  ]);
  expect(related(3)).toEqual({ islets: [], unconfirmedRegions: ["禾夏H83区"] });
  expect(related(4)).toEqual({ islets: [], unconfirmedRegions: [] });
  starsea.regions[1]!.encounters.push({ neighborId: 4, candidateIsletIds: [79] });
  expect(related(4).islets).toMatchObject([
    { id: 79, regions: ["沐雪季·禾夏H84区"], anchor: "encounters-2" },
  ]);
});

test("星屿按区域与探索顺序排列，候选去重并保留可筛选的区域归属", () => {
  const list = toStarseaList(starseaFixture(), imageIndex, catalogFixture().catalog, neighbors);
  expect(list.regions.map(({ id }) => id)).toEqual([1, 2]);
  expect(list.islets.map(({ id }) => id)).toEqual([125, 24, 79, 76]);
  expect(
    filterIslets(list.islets, {
      ...starseaSearchDefaults,
      sort: "original",
      q: "",
      region: 1,
    }).rows.map(({ id }) => id),
  ).toEqual([125, 24, 79, 76]);
  expect(
    filterIslets(list.islets, {
      ...starseaSearchDefaults,
      sort: "original",
      q: "",
      region: 2,
    }).rows.map(({ id }) => id),
  ).toEqual([24, 79]);
});

test("星海按星屿名匹配，并与区域筛选取交集", () => {
  const { islets } = toStarseaList(
    starseaFixture(),
    imageIndex,
    catalogFixture().catalog,
    neighbors,
  );
  expect(
    filterIslets(islets, {
      ...starseaSearchDefaults,
      q: "",
      region: null,
      sort: "name-asc",
    }).rows.map((row) => row.id),
  ).toEqual([24, 76, 79, 125]);
  for (const q of ["星屿 7", "xing yu 7", "xy7"]) {
    expect(
      filterIslets(islets, {
        ...starseaSearchDefaults,
        sort: "original",
        q,
        region: null,
      }).rows.map(({ id }) => id),
    ).toEqual([79, 76]);
    const { rows, counts } = filterIslets(islets, {
      ...starseaSearchDefaults,
      sort: "original",
      q,
      region: 2,
    });
    expect(rows.map(({ id }) => id)).toEqual([79]);
    expect(counts).toEqual(
      new Map([
        ["", 2],
        ["1", 2],
        ["2", 1],
      ]),
    );
  }
  expect(
    filterIslets(islets, { ...starseaSearchDefaults, sort: "original", q: "禾夏", region: 1 }).rows,
  ).toEqual([]);
});

test("按所选区域区分探索和仅邂逅，保留图标和访问条件", () => {
  const starsea = starseaFixture();
  starsea.regions[1]!.encounters[0]!.candidateIsletIds!.push(125);
  starsea.iconStyles.push({ id: 5, name: "昆虫", icon: null }, { id: 13, name: "PLUS昆虫", icon });
  const island = starsea.islets.find((islet) => islet.id === 125)!;
  island.iconStyleId = 13;
  island.requiredDistinctVisits = 8;
  const { catalog, gameplayTags } = catalogFixture();
  const { islets } = toStarseaList(starsea, imageIndex, catalog, neighbors);
  const search = { ...starseaSearchDefaults, q: "125", region: 2 };
  expect(filterIslets(islets, { ...search, scope: "exploration" }).rows).toEqual([]);
  const result = filterIslets(islets, { ...search, scope: "encounter" });
  expect(result.rows).toMatchObject([
    { id: 125, exploration: false, requiredDistinctVisits: 8, icon: imageIndex.images[1].file },
  ]);
  expect(result.counts.get("1")).toBeUndefined();
  const detail = toIsletDetail(
    125,
    starsea,
    imageIndex,
    catalog,
    neighborFixture().database,
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(detail).toMatchObject({ requiredDistinctVisits: 8, levelWeights: [100] });
});

test("仅搜索星屿名，邂逅友邻按区域展示并跨区去重", () => {
  const { islets } = toStarseaList(
    starseaFixture(),
    imageIndex,
    catalogFixture().catalog,
    neighbors,
  );
  expect(filterIslets(islets, { ...starseaSearchDefaults, q: "绵朵莉" }).rows).toEqual([]);
  const search = { ...starseaSearchDefaults, q: "79" };
  expect(filterIslets(islets, search).rows[0]?.neighbors).toMatchObject([
    { name: "蛮蛮" },
    { name: "绵朵莉" },
  ]);
  expect(filterIslets(islets, { ...search, region: 2 }).rows[0]?.neighbors).toMatchObject([
    { name: "蛮蛮" },
  ]);
});

test("名称搜索排除物品及学名，探索数量按星屿去重并排除仅邂逅关联", () => {
  const starsea = starseaFixture();
  const { catalog, gameplayTags } = catalogFixture();
  const { database } = neighborFixture();
  gameplayTags.tags.push({ id: 37, internalName: "河鱼", displayName: "河鱼", parentId: null });
  addFixtureRecords(catalog, gameplayTags, {
    id: 11,
    name: "锦鲤",
    kind: "creature",
    scientificName: "Cyprinus carpio",
    tagIds: [37],
  });
  for (const islet of starsea.islets) islet.displayedSpecialtyIds = [11];
  const { islets } = toStarseaList(starsea, imageIndex, catalog, database);
  for (const q of ["锦鲤", "cyprinus"]) {
    expect(filterIslets(islets, { ...starseaSearchDefaults, q }).rows).toEqual([]);
  }
  const result = filterIslets(islets, {
    ...starseaSearchDefaults,
    scope: "exploration",
    region: 1,
  });
  expect(result.rows.map((row) => row.id)).toEqual([125, 24]);
  expect(result.scopes.get("encounter")).toBe(2);
  expect(result.rows[0]?.specialties).toMatchObject([{ name: "锦鲤" }]);
  expect(result.rows[0]?.creatures).toMatchObject([{ name: "锦鲤" }]);
  const tags = createGameplayTagIndex(gameplayTags.tags);
  expect(
    toIsletDetail(125, starsea, imageIndex, catalog, database, tags)?.specialties,
  ).toMatchObject([{ explorationCount: 2 }]);
  expect(toIsletDetail(79, starsea, imageIndex, catalog, database, tags)?.levelWeights).toEqual([]);
});

test("植物以标签祖先分组，重复祖先去重，缺失或冲突的分类拒绝打包", () => {
  const starsea = starseaFixture();
  const island = starsea.islets.find((entry) => entry.id === 125)!;
  island.displayedSpecialtyIds = [101];
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    { id: 23, internalName: "树", displayName: "树木", parentId: null },
    { id: 31, internalName: "灌木", displayName: "灌木丛", parentId: null },
    { id: 102, internalName: "松树", displayName: "松树", parentId: 23 },
  );
  const tags = createGameplayTagIndex(gameplayTags.tags);
  const { database } = neighborFixture();
  const project = (tagIds: number[]) => {
    const items = { ...catalog, items: [] };
    addFixtureRecords(items, gameplayTags, {
      id: 101,
      kind: "plant",
      name: "迎客松",
      omnidexTab: { id: 301, label: "环境植物" },
      tagIds,
    });
    return toIsletDetail(125, starsea, imageIndex, items, database, tags)?.specialties;
  };
  expect(project([102, 23])).toMatchObject([{ group: { id: 23, label: "树木" } }]);
  expect(project([31])).toMatchObject([{ group: { id: 31, label: "灌木丛" } }]);
  expect(() => project([])).toThrow("实际匹配 0 个");
  expect(() => project([102, 31])).toThrow("实际匹配 2 个");
});

test("登岛概率按权重总和换算，保留中间空等级", () => {
  expect(levelProbabilities([100, 35, 10])).toEqual([100 / 145, 35 / 145, 10 / 145]);
  expect(levelProbabilities([55, 35, 0, 10])).toEqual([0.55, 0.35, 0, 0.1]);
  expect(levelProbabilities([])).toEqual([]);
});

test("详情按星屿关联物资与友邻，区分空配置和空条目", () => {
  const starsea = starseaFixture();
  const { database, mapping } = neighborFixture();
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push({ id: 37, internalName: "河鱼", displayName: "河鱼", parentId: null });
  const relatedImages = {
    conceptIcons: emptyConceptIcons(),
    images: [...imageIndex.images, ...mapping.images],
  };
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      id: 11,
      name: "同名鱼",
      kind: "creature",
      tagIds: [37],
      image: { assetId: "item", variant: "icon" },
    },
    { id: 12, name: "同名鱼", kind: "reference", image: icon },
    {
      id: 13,
      name: "创想卡",
      kind: "inspoCard",
      tagIds: [37],
      craftingRecipe: { productItemId: 99, craftingMaterials: null },
    },
    { id: 14, name: "友邻服饰", kind: "neighborOutfit", tagIds: [37] },
  );
  starsea.islets.find(({ id }) => id === 125)!.displayedCreatureIds!.push(13, 14);
  const tags = createGameplayTagIndex(gameplayTags.tags);
  const detail = toIsletDetail(125, starsea, relatedImages, catalog, database, tags);
  expect(detail?.creatures).toMatchObject([
    {
      id: 11,
      name: "同名鱼",
      image: `assets/${"5".repeat(64)}.webp`,
      rarity: null,
      browsable: true,
    },
    { id: 13, name: "创想卡", image: null, rarity: null, browsable: false },
    { id: 14, name: "友邻服饰", image: null, rarity: null, browsable: true },
  ]);
  expect(detail?.specialties).toEqual([]);
  expect(detail?.regions).toMatchObject([
    {
      id: 1,
      encounterAnchor: "encounters",
      neighbors: [{ id: 1, name: "蛮蛮", avatar: `assets/${"c".repeat(64)}.webp` }],
    },
  ]);
  const missingRole = {
    ...relatedImages,
    images: relatedImages.images.filter((image) => image.assetId !== "role"),
  };
  const candidate = toIsletDetail(79, starsea, missingRole, catalog, database, tags);
  expect(candidate?.regions).toMatchObject([
    {
      id: 1,
      encounterAnchor: "encounters",
      neighbors: [
        { id: 1, avatar: null },
        { id: 2, avatar: null },
      ],
    },
    { id: 2, encounterAnchor: "encounters-2", neighbors: [{ id: 1, avatar: null }] },
  ]);
  expect(candidate?.specialties).toBeNull();
  expect(toIsletDetail(24, starsea, imageIndex, catalog, database, tags)?.regions).toMatchObject([
    { id: 1, neighbors: [] },
    { id: 2, neighbors: [] },
  ]);
  expect(toIsletDetail(999, starsea, imageIndex, catalog, database, tags)).toBeNull();
});

test("关联缺失时报告数据错误", () => {
  const starsea = starseaFixture();
  const { database, catalog } = neighborFixture();
  const tags = createGameplayTagIndex([]);
  starsea.islets = [];
  expect(() => toIsletDetail(125, starsea, imageIndex, catalog, database, tags)).toThrow(
    "islet: 125",
  );
});
