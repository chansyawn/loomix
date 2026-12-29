import { emptyConceptIcons } from "@loomix/schema/assets";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import type { Starsea } from "@loomix/schema/starsea";
import { createViewEncoder, decodeView } from "@loomix/schema/website-resources";
import { expect, test } from "vite-plus/test";
import { vignette } from "../../../../../packages/schema/tests/fixture";
import { addFixtureRecords, catalogFixture } from "@/features/omnidex/data/fixture";
import { neighborFixture } from "@/features/neighbors/fixture";
import { filterIslets, groupIslets, mapSelection, resolveMapPosition } from "./query";
import { starseaSearchDefaults } from "./search";
import { creatureSpawnSources, isletFlowerIds, isletSpawnTiers, mineralTagId } from "./spawns";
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
const noTags = createGameplayTagIndex([]);
const imageIndex: ImageIndex = {
  conceptIcons: emptyConceptIcons(),
  images: [illustration, icon].map((ref) => {
    const sha256 = (ref === illustration ? "a" : "b").repeat(64);
    return { ...ref, file: `assets/${sha256}.webp`, sha256, bytes: 1, width: 10, height: 10 };
  }),
};

function starseaFixture(): Starsea {
  return {
    flowerSpawns: [],
    regions: [
      {
        id: 1,
        name: "禾夏H83区",
        galaxyName: "禾夏",
        unlockTip: null,
        map: null,
        stationImage: null,
        explorationIsletIds: [125, 24],
        creatureSpawns: [],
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
        creatureSpawns: [],
        encounters: [{ neighborId: 1, candidateIsletIds: [79] }],
      },
    ],
    islets: [24, 76, 79, 125, 999].map((id) => ({
      id,
      name: `星屿 ${id}`,
      iconStyleId: 1,
      lockedHour: 12,
      requiredDistinctVisits: null,
      levelWeights: [100],
      illustration: id === 125 ? illustration : null,
      displayedCreatureIds: id === 125 ? [12, 11] : null,
      displayedSpecialtyIds: id === 125 ? [] : null,
    })),
    iconStyles: [{ id: 1, name: "水域", icon }],
  };
}

function spawnFixture() {
  const starsea = starseaFixture();
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    { id: 37, internalName: "河鱼", displayName: "河鱼", parentId: null },
    { id: 22, internalName: "昆虫", displayName: "昆虫", parentId: null },
    { id: mineralTagId, internalName: "矿石", displayName: "矿石", parentId: null },
  );
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 11, name: "河鱼甲", kind: "creature", tagIds: [37] },
    { id: 12, name: "昆虫乙", kind: "creature", tagIds: [22] },
    { id: 13, name: "河鱼丙", kind: "creature", tagIds: [37], scientificName: "Test eel" },
  );
  const tags = createGameplayTagIndex(gameplayTags.tags);
  const templates = [vignette(2001)];
  const river = { itemId: 11, weights: [1, 2, 3] as [number, number, number], vignetteId: null };
  const insect = { ...river, itemId: 12 };
  const extra = { ...river, itemId: 13 };
  starsea.regions[0].creatureSpawns = [
    {
      tagId: 37,
      variant: "regular",
      candidates: [river, { ...extra, weights: [3, 2, 2], vignetteId: 2001 }],
    },
    { tagId: 37, variant: "night", candidates: [river] },
    { tagId: 22, variant: "regular", candidates: [insect] },
  ];
  starsea.regions[1].creatureSpawns = [{ tagId: 37, variant: "night", candidates: [extra] }];
  starsea.regions[1].encounters[0].candidateIsletIds!.push(125);
  return { starsea, catalog, tags, templates };
}

test("按星屿锁时合并本岛和同区生物，各类别单独计算，区域条件保留在生物来源", () => {
  const { starsea, catalog, tags, templates } = spawnFixture();
  const detail = () => toIsletDetail(125, starsea, imageIndex, catalog, neighbors, tags)!;
  const islet = detail();
  expect(islet.lockedHour).toBe(12);
  expect(islet.creatures).toMatchObject([
    { id: 11, listed: true, sources: [{ regionId: 1, shares: [0.25, 0.5, 0.6] }] },
    {
      id: 13,
      listed: false,
      aliases: ["Test eel"],
      group: { id: 37 },
      sources: [{ regionId: 1, shares: [0.75, 0.5, 0.4] }],
    },
    { id: 12, listed: true, sources: [{ regionId: 1, shares: [1, 1, 1] }] },
  ]);
  expect(creatureSpawnSources(starsea, 13, templates, tags)).toMatchObject([
    {
      region: { id: 1 },
      categoryIsletCount: 1,
      weights: [{ variant: "regular", shares: [0.75, 0.5, 0.4], vignette: { id: 2001 } }],
    },
    {
      region: { id: 2 },
      categoryIsletCount: 0,
      weights: [{ variant: "night", shares: [1, 1, 1], vignette: null }],
    },
  ]);
  expect(itemExplorationHints(starsea, 13, createImageResolver(imageIndex))).toEqual([]);
  const island = starsea.islets.find(({ id }) => id === 125)!;
  island.displayedCreatureIds = [11];
  expect(detail().creatures.map(({ id }) => id)).toEqual([11, 13]);
  island.lockedHour = 0;
  expect(detail().creatures).toMatchObject([
    { id: 11, sources: [{ regionId: 1, shares: [1, 1, 1] }] },
  ]);
});

test("星屿详情按生物去重，独立保留各探索区域的概率，拒绝缺项、重复和跨区混算", () => {
  const { starsea, catalog, tags } = spawnFixture();
  const [first, second] = starsea.regions;
  second.explorationIsletIds.push(125);
  second.creatureSpawns.push(structuredClone(first.creatureSpawns[0]));
  second.creatureSpawns[1].candidates[1].weights = [1, 2, 3];
  const islet = toIsletDetail(125, starsea, imageIndex, catalog, neighbors, tags)!;
  const path = "islets/details/125";
  const encode = createViewEncoder(imageIndex, "zh-CN");
  const decode = () => decodeView(encode(path, islet), "zh-CN", path);
  expect(decode().data).toEqual(islet);
  expect(islet.creatures).toHaveLength(3);
  const extra = islet.creatures.find(({ id }) => id === 13)!;
  expect(extra.sources).toEqual([
    { regionId: 1, shares: [0.75, 0.5, 0.4] },
    { regionId: 2, shares: [0.5, 0.5, 0.5] },
  ]);
  islet.creatures.push(extra);
  expect(decode).toThrow("星屿生物重复");
  islet.creatures.pop();
  const sources = extra.sources;
  extra.sources = [];
  expect(decode).toThrow("区域生物缺少刷新来源");
  extra.sources = sources;
  extra.sources.pop();
  expect(decode).toThrow("每档刷新概率之和应为 1");
  extra.sources.push({ regionId: 1, shares: [0.5, 0.5, 0.5] });
  expect(decode).toThrow("只能有一份刷新概率");
  extra.sources[1].regionId = 2;
  islet.explorationRegions = [1];
  expect(decode).toThrow("探索区域");
});

test("同一区域合并昼夜重复的权重，候选条件或占比不同时保留分时数据", () => {
  const { starsea, tags, templates } = spawnFixture();
  const sources = () => creatureSpawnSources(starsea, 11, templates, tags)!;
  const [day, night] = starsea.regions[0].creatureSpawns;
  expect(sources()).toMatchObject([{ weights: [{ variant: "regular" }, { variant: "night" }] }]);
  night.candidates = structuredClone(day.candidates);
  expect(sources()).toMatchObject([{ weights: [{ variant: null, shares: [0.25, 0.5, 0.6] }] }]);
  night.candidates[0].vignetteId = 2001;
  expect(sources()[0].weights).toHaveLength(2);
});

test("区域生物名称和别名可搜索，保留分类与区域筛选，单岛名单和计数独立", () => {
  const { starsea, catalog, tags } = spawnFixture();
  const { regions, islets } = toStarseaList(starsea, imageIndex, catalog, neighbors, tags);
  const find = (q: string, resource = 37) =>
    filterIslets(islets, { ...starseaSearchDefaults, q, region: 1, resource }, regions);
  const results = find("test eel");
  expect(results.rows).toEqual([]);
  expect(results.regional).toMatchObject([
    { item: { id: 13, variant: "regular" }, region: { id: 1 }, categoryIsletCount: 1 },
  ]);
  expect(results.counts.get("2")).toBe(1);
  expect(results.resourceCounts.get("37")).toBe(1);
  expect(find("河鱼丙").regional).toEqual(results.regional);
  expect(find("河鱼丙", 22).regional).toEqual([]);
  expect(find("河鱼甲").regional).toEqual([]);
  expect(find("").regional).toEqual([]);
  expect(
    filterIslets(islets, { ...starseaSearchDefaults, q: "河鱼丙", scope: "encounter" }, regions)
      .regional,
  ).toEqual([]);
});

test("奇季筛选同时约束区域候选、类别与时段，跨区邂逅不能借用另一片星海的资源", () => {
  const { starsea, catalog, tags } = spawnFixture();
  const marks = new Map([[2, [{ id: 1, name: "沐雪季", image: null }]]]);
  const { regions, islets } = toStarseaList(starsea, imageIndex, catalog, neighbors, tags, marks);
  const search = { ...starseaSearchDefaults, themeSeasons: ["1"], resource: 37 };
  const result = filterIslets(islets, { ...search, q: "河鱼丙" }, regions);
  expect(result.regional).toMatchObject([{ region: { id: 2 }, time: "night" }]);
  expect(result.counts.get("")).toBe(1);
  expect(result.resourceCounts.get("37")).toBe(1);
  expect(result.seasonCounts.get("1")).toBe(1);
  expect(filterIslets(islets, { ...search, q: "河鱼丙", time: "day" }, regions).regional).toEqual(
    [],
  );
  expect(filterIslets(islets, search, regions).rows.map(({ id }) => id)).not.toContain(125);
});

test("区域查找范围按生物时段匹配星屿，搜索与图鉴回链的岛数一致", () => {
  const { starsea, catalog, tags, templates } = spawnFixture();
  const nightIslet = starsea.islets.find(({ id }) => id === 24)!;
  nightIslet.lockedHour = 0;
  nightIslet.displayedCreatureIds = [11];
  const { regions, islets } = toStarseaList(starsea, imageIndex, catalog, neighbors, tags);
  const search = { ...starseaSearchDefaults, region: 1, resource: 37 };
  const q = "河鱼丙";
  const result = filterIslets(islets, { ...search, q }, regions).regional[0]!;
  expect(result).toMatchObject({ time: "day", categoryIsletCount: 1 });
  expect(creatureSpawnSources(starsea, 13, templates, tags)?.[0].categoryIsletCount).toBe(
    result.categoryIsletCount,
  );
  const night = filterIslets(islets, { ...search, q, time: "night" }, regions);
  expect(night.regional).toEqual([]);
  expect(night.timeCounts.get("day")).toBe(1);
  expect(night.timeCounts.get("")).toBe(1);
  expect(night.resourceCounts.get("37")).toBeUndefined();
  expect(filterIslets(islets, { ...search, time: result.time }).rows.map(({ id }) => id)).toEqual([
    125,
  ]);
  const filtered = filterIslets(islets, { ...search, time: "night" });
  expect(filtered.rows.map(({ id }) => id)).toEqual([24]);
  expect(Object.fromEntries(filtered.timeCounts)).toEqual({ "": 2, day: 1, night: 1 });
  expect(filterIslets(islets, search).rows).toHaveLength(2);
  expect(creatureSpawnSources(starsea, 11, templates, tags)?.[0].categoryIsletCount).toBe(2);
});

test("全天区域候选分别计入昼夜，选定时段缩小查找范围，跨区星屿只计一次", () => {
  const { starsea, catalog, tags } = spawnFixture();
  const [day, night] = starsea.regions[0].creatureSpawns;
  night.candidates = structuredClone(day.candidates);
  const island = starsea.islets.find(({ id }) => id === 24)!;
  island.lockedHour = 0;
  island.displayedCreatureIds = [11];
  const { regions, islets } = toStarseaList(starsea, imageIndex, catalog, neighbors, tags);
  const search = { ...starseaSearchDefaults, q: "河鱼丙", region: 1, resource: 37 };
  const all = filterIslets(islets, search, regions);
  expect(all.regional).toMatchObject([{ time: "", categoryIsletCount: 2 }]);
  const filtered = filterIslets(islets, { ...search, time: "night" }, regions);
  expect(filtered.regional).toMatchObject([{ time: "night", categoryIsletCount: 1 }]);
  expect(Object.fromEntries(filtered.timeCounts)).toEqual({ "": 1, day: 1, night: 1 });
  const acrossRegions = filterIslets(islets, starseaSearchDefaults, regions);
  expect(Object.fromEntries(acrossRegions.timeCounts)).toEqual({ "": 4, day: 3, night: 1 });
});

test("花色按资源档位和完整的三色名单匹配，第四级复用丰饶，单档和混色不推断花色", () => {
  const starsea = starseaFixture();
  const island = starsea.islets.find(({ id }) => id === 125)!;
  starsea.flowerSpawns = [
    { id: 1, itemIds: [21, 22, 23] },
    { id: 2, itemIds: [31, 32, 33] },
  ];
  const colors = () => isletFlowerIds(island, starsea.flowerSpawns);
  island.displayedSpecialtyIds = [21, 23, 22];
  expect(colors()).toBeNull();
  island.levelWeights = [55, 35, 10];
  expect(colors()).toEqual([21, 22, 23]);
  island.levelWeights = [55, 35, 8, 2];
  expect(colors()).toEqual([21, 22, 23, 23]);
  expect(itemExplorationHints(starsea, 23, createImageResolver(imageIndex))).toMatchObject([
    { id: 125, flowerLevels: [3, 4] },
  ]);
  island.displayedSpecialtyIds.push(31);
  expect(colors()).toBeNull();
  island.displayedSpecialtyIds = [23];
  expect(colors()).toBeNull();
  expect(itemExplorationHints(starsea, 23, createImageResolver(imageIndex))[0]).not.toHaveProperty(
    "flowerLevels",
  );
});

test("资源筛选仅命中探索归属，跨区计数去重，矿石星屿仅提供敲矿入口", () => {
  const { starsea, catalog, tags } = spawnFixture();
  starsea.iconStyles.push({ id: 6, name: "矿石", icon });
  starsea.islets.find(({ id }) => id === 24)!.iconStyleId = 6;
  const { islets } = toStarseaList(starsea, imageIndex, catalog, neighbors, tags);
  const result = filterIslets(islets, { ...starseaSearchDefaults, resource: 37 });
  expect(result.resources.map(({ id }) => id)).toEqual([37, 22, mineralTagId]);
  expect(result.rows).toMatchObject([{ id: 125, regions: [{ id: 1 }] }]);
  expect(result.resourceCounts.get(String(mineralTagId))).toBe(1);
  expect(result.resourceCounts.get("22")).toBe(1);
  expect(result.scopes.has("encounter")).toBe(false);
  expect(result.counts.has("2")).toBe(false);
  expect(filterIslets(islets, { ...starseaSearchDefaults, resource: 37, region: 2 }).rows).toEqual(
    [],
  );
  expect(filterIslets(islets, { ...starseaSearchDefaults, q: "河鱼丙" }).rows).toEqual([]);
  const detail = (id: number) => toIsletDetail(id, starsea, imageIndex, catalog, neighbors, tags)!;
  expect(detail(24).mining).toBe(true);
  expect(detail(24)).not.toHaveProperty("mineralSpawns");
  expect(detail(79)).toMatchObject({ mining: false, creatures: [] });
});

test("没有地图的区域保留车站插画作为缩略图", () => {
  const starsea = starseaFixture();
  starsea.regions[0].stationImage = illustration;
  const list = toStarseaList(starsea, imageIndex, catalogFixture().catalog, neighbors, noTags);
  expect(list.regions[0].stationImage).toBe(imageIndex.images[0].file);
});

test("区域地图同时保留车站插画、底图尺寸和点位，缺少地图资源时拒绝打包", () => {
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
  starsea.regions[0].stationImage = illustration;
  const project = (images: ImageIndex["images"]) =>
    toStarseaList(starsea, { ...imageIndex, images }, catalogFixture().catalog, neighbors, noTags);
  const list = project(imageIndex.images);
  expect(list.regions[0].stationImage).toBe(imageIndex.images[0].file);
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
    toStarseaList(starsea, imageIndex, catalogFixture().catalog, neighbors, noTags).islets[0],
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
      noTags,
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
      noTags,
    ).islets[0].image,
  ).toBeNull();
});

test("友邻回链合并明确的候选星屿，保留各自区域并省略未知候选", () => {
  const starsea = starseaFixture();
  const related = (id: number) =>
    neighborEncounterIslets(starsea, id, createImageResolver(imageIndex));
  expect(related(1)).toMatchObject([
    { id: 125, regions: ["禾夏H83区"] },
    { id: 79, regions: ["禾夏H83区", "沐雪季·禾夏H84区"] },
  ]);
  expect(related(3)).toEqual([]);
  expect(related(4)).toEqual([]);
  starsea.regions[1]!.encounters.push({ neighborId: 4, candidateIsletIds: [79] });
  expect(related(4)).toMatchObject([
    { id: 79, regions: ["沐雪季·禾夏H84区"], anchor: "encounters-2" },
  ]);
});

test("星屿按区域与探索顺序排列，候选去重并保留可筛选的区域归属", () => {
  const list = toStarseaList(
    starseaFixture(),
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
  );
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

test("奇季、区域、邂逅范围匹配同一条归属，跨区星屿去重并清除失效定位", () => {
  const starsea = starseaFixture();
  starsea.regions[1]!.encounters[0]!.candidateIsletIds!.push(125);
  const marks = new Map([[2, [{ id: 1, name: "沐雪季", image: null }]]]);
  const { islets } = toStarseaList(
    starsea,
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
    marks,
  );
  const search = { ...starseaSearchDefaults, themeSeasons: ["1"] };
  const crossed = filterIslets(islets, { ...search, region: 1 });
  expect(crossed.rows).toEqual([]);
  expect(crossed.counts.get("2")).toBe(3);
  const { rows, seasonCounts } = filterIslets(islets, { ...search, scope: "encounter" });
  expect(rows.map((row) => row.id)).toEqual([125, 79]);
  expect(rows.every((row) => row.regions.length === 1 && row.regions[0]?.id === 2)).toBe(true);
  expect(seasonCounts.get("1")).toBe(2);
  const after = filterIslets(islets, search, [], new Set([1]));
  expect(after.rows.filter((row) => row.encounterEnded).map((row) => row.id)).toEqual([125, 79]);
  expect(after.rows.find((row) => row.id === 24)?.encounterEnded).toBe(false);
  const stale = resolveMapPosition(rows, { ...search, mapRegion: 1, islet: 24 });
  expect(stale.mapRegion).toBeUndefined();
  expect(stale.islet).toBeUndefined();
  const valid = { ...search, mapRegion: 2, islet: 125 };
  expect(resolveMapPosition(rows, valid)).toEqual(valid);
  expect(
    filterIslets(islets, { ...search, scope: "exploration" }).rows.map((row) => row.id),
  ).toEqual([24]);
});

test("星海按星屿名匹配，并与区域筛选取交集", () => {
  const { islets } = toStarseaList(
    starseaFixture(),
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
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
  const { islets } = toStarseaList(starsea, imageIndex, catalog, neighbors, noTags);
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

test("搜索邂逅友邻只命中有关联的区域，并把命中项放到最前", () => {
  const { islets } = toStarseaList(
    starseaFixture(),
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
  );
  const byNeighbor = { ...starseaSearchDefaults, q: "绵朵莉" };
  const { rows, counts } = filterIslets(islets, byNeighbor);
  expect(rows.map(({ id }) => id)).toEqual([79, 76]);
  expect(rows[0]).toMatchObject({
    matched: { kind: "neighbors", id: 2, name: "绵朵莉" },
    regions: [{ id: 1 }],
  });
  expect(rows[0]?.neighbors[0]?.name).toBe("绵朵莉");
  for (const q of ["咪朵", "Mianduo"])
    expect(filterIslets(islets, { ...byNeighbor, q }).rows).toEqual(rows);
  expect(counts.get("2")).toBeUndefined();
  expect(filterIslets(islets, { ...byNeighbor, region: 2 }).rows).toEqual([]);
  const search = { ...starseaSearchDefaults, q: "79" };
  expect(filterIslets(islets, search).rows[0]?.neighbors).toMatchObject([
    { name: "蛮蛮" },
    { name: "绵朵莉" },
  ]);
  expect(filterIslets(islets, { ...search, region: 2 }).rows[0]?.neighbors).toMatchObject([
    { name: "蛮蛮" },
  ]);
});

test("按特产和生物学名搜索，结果按星屿去重且保留完整关联", () => {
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
  const { islets } = toStarseaList(
    starsea,
    imageIndex,
    catalog,
    database,
    createGameplayTagIndex(gameplayTags.tags),
  );
  for (const q of ["锦鲤", "cyprinus"]) {
    const { rows } = filterIslets(islets, { ...starseaSearchDefaults, q });
    expect(rows.map(({ id }) => id)).toEqual([125, 24, 79, 76]);
    expect(rows[0]).toMatchObject({ matched: { kind: "specialties", id: 11, name: "锦鲤" } });
    expect(rows[0]?.creatures[0]?.id).toBe(11);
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

test("同名特产和生物只标明通过学名命中的生物", () => {
  const { islets } = toStarseaList(
    starseaFixture(),
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
  );
  const islet = {
    ...islets[0]!,
    specialties: [{ id: 100, name: "锦鲤", image: null }],
    creatures: [{ id: 101, name: "锦鲤", image: null, aliases: ["Cyprinus carpio"] }],
  };
  const { rows } = filterIslets([islet], { ...starseaSearchDefaults, q: "cyprinus" });
  expect(rows[0]?.matched).toEqual({ kind: "creatures", id: 101, name: "锦鲤" });
});

test("卡片和表格跨区去重并全局排序，地图保留各区的归属和探索优先顺序", () => {
  const source = starseaFixture();
  source.regions[1]!.explorationIsletIds.push(999);
  source.islets.find(({ id }) => id === 999)!.name = "星屿 32";
  const { regions, islets } = toStarseaList(
    source,
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
  );
  const { rows } = filterIslets(islets, { ...starseaSearchDefaults, sort: "name-asc" });
  expect(rows.map(({ id }) => id)).toEqual([24, 999, 76, 79, 125]);
  expect(rows[0]?.regions.map(({ id }) => id)).toEqual([1, 2]);
  expect(groupIslets(regions, rows).map((group) => group.rows.map(({ id }) => id))).toEqual([
    [24, 125, 76, 79],
    [24, 999, 79],
  ]);
  expect(rows.map(({ id }) => id)).toEqual([24, 999, 76, 79, 125]);
});

test("全部目录保留区域归属，同一座岛按所在区域展示探索或仅邂逅", () => {
  const source = starseaFixture();
  source.regions[1]!.encounters[0]!.candidateIsletIds!.push(125);
  const { regions, islets } = toStarseaList(
    source,
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
  );
  const { rows } = filterIslets(islets, starseaSearchDefaults);
  const groups = groupIslets(regions, rows);
  expect(rows).toHaveLength(4);
  expect(groups.map((group) => group.rows.map((row) => row.id))).toEqual([
    [125, 24, 79, 76],
    [24, 125, 79],
  ]);
  expect(groups[0]?.rows[0]?.exploration).toBe(true);
  const target = mapSelection(groups, { ...starseaSearchDefaults, mapRegion: 2, islet: 125 });
  expect(target?.selected).toMatchObject({ id: 125, exploration: false, regions: [{ id: 2 }] });
  expect(mapSelection(groups, starseaSearchDefaults)?.group.region.id).toBe(1);
  expect(mapSelection(groups, { ...starseaSearchDefaults, mapRegion: 2 })?.selected.id).toBe(24);
  expect(mapSelection(groups, { ...starseaSearchDefaults, islet: 76 })?.group.region.id).toBe(1);
  expect(mapSelection([], starseaSearchDefaults)).toBeNull();
});

test("跨区查询优先定位命中结果，忽略失效的岛和区域", () => {
  const { regions, islets } = toStarseaList(
    starseaFixture(),
    imageIndex,
    catalogFixture().catalog,
    neighbors,
    noTags,
  );
  const search = { ...starseaSearchDefaults, q: "绵朵莉", mapRegion: 2, islet: 24 };
  const { rows } = filterIslets(islets, search);
  const groups = groupIslets(regions, rows);
  expect(groups).toHaveLength(1);
  expect(mapSelection(groups, search)?.selected.id).toBe(79);
  expect(mapSelection(groups, search)?.group.region.id).toBe(1);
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

test("生物表只比较可登岛等级，第四级复用第三档，空等级不使后续档位前移", () => {
  expect(isletSpawnTiers([])).toEqual([]);
  expect(isletSpawnTiers([100])).toEqual([{ tier: 0, levels: [1] }]);
  expect(isletSpawnTiers([55, 35, 8, 2])).toEqual([
    { tier: 0, levels: [1] },
    { tier: 1, levels: [2] },
    { tier: 2, levels: [3, 4] },
  ]);
  expect(isletSpawnTiers([55, 35, 0, 10]).at(-1)).toEqual({ tier: 2, levels: [4] });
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
      listed: true,
      sources: [],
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
