import { itemLocation } from "../entry-location";
import { listFilterChips } from "../filters/filter-chips";
import { flattenFilterOptions } from "../filters/filter-types";
import { expect, test, vi } from "vite-plus/test";
import {
  catalogFixture,
  imageIndexFixture,
  addFixtureRecords,
  fixtureRequest,
} from "../data/fixture";
import { createOmnidexIndex, type OmnidexIndex } from "../data/omnidex";
import { loadOmnidexView, projectOmnidexBrowse, restoreOmnidexBrowse } from "./data";
import { queryOmnidex, filterGroups } from "./query";
import { omnidexSearchSchema, emptyQuery } from "./search";
import { plantItemFixture, plantSeedFixture, plantsDataFixture } from "@/features/plants/fixture";

function groupRecords(memberIds: number[] | null) {
  return (["furniture", "clothing", "creature", "plant", "dish"] as const).map(
    (memberKind, index) => ({
      id: 1000 + index,
      name: `集合${memberKind}`,
      description: "集合专属介绍",
      image: null,
      rarity: null,
      memberKind,
      memberIds,
    }),
  );
}

function browseFixture(index: OmnidexIndex) {
  return restoreOmnidexBrowse(projectOmnidexBrowse(index, new Map()));
}

function browseResources(...records: object[]) {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    { id: 1, internalName: "颜色", parentId: null, displayName: "颜色" },
    { id: 2, internalName: "材质", parentId: null, displayName: "材质" },
    { id: 3, internalName: "艺术风格", parentId: null, displayName: "艺术风格" },
    {
      id: 11,
      internalName: "颜色_花红",
      parentId: 1,
      displayName: "红色花朵",
    },
    { id: 12, internalName: "材质_木", parentId: 2, displayName: "木质" },
    { id: 13, internalName: "风格_自然", parentId: 3, displayName: "自然" },
  );
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      id: 1,
      name: "花材",
      description: "白名单花材",
      rarity: 2,
      image: null,
      kind: "material",
      classificationTags: [],
      tagIds: [11, 12, 13],
    },
    {
      id: 2,
      name: "第二件",
      rarity: null,
      image: null,
      description: null,
      kind: "material",
      category: null,
    },
  );
  addFixtureRecords(catalog, gameplayTags, ...records);
  catalog.items.push({
    kind: "reference",
    id: 99,
    name: "隐藏材料",
    description: null,
    image: null,
  });
  return { catalog, gameplayTags };
}

function data(...records: object[]) {
  const { catalog, gameplayTags } = browseResources(...records);
  return browseFixture(createOmnidexIndex(catalog, imageIndexFixture(catalog), gameplayTags));
}

test("列表资料可独立传输，恢复后支持标签和拼音联合筛选", async ({ onTestFinished }) => {
  vi.stubGlobal("fetch", fixtureRequest(browseResources()));
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const { data } = await loadOmnidexView("items");
  if (!("rows" in data)) throw new Error("物品视图缺少条目");
  const source = restoreOmnidexBrowse(structuredClone(data));
  expect(source.tags.visibleOption(11)?.label).toBe("红色花朵");
  const { rows } = queryOmnidex(source, { ...emptyQuery(), q: "hc", tags: ["11"] });
  expect(rows.map((row) => row.name)).toEqual(["花材"]);
});

test("搜索只匹配正式物品的显示名称及其拼音", () => {
  const source = data();
  for (const q of ["花材", "huacai", "hc"]) {
    expect(queryOmnidex(source, { ...emptyQuery(), q }).rows.map((row) => row.id)).toEqual([1]);
  }
  for (const q of ["1", "白名单", "隐藏材料"]) {
    expect(queryOmnidex(source, { ...emptyQuery(), q }).total).toBe(0);
  }
});
test("原始标签名称、枚举及显示名不参与文本搜索", () => {
  const source = data();
  for (const q of ["植物", "颜色_花红", "redflower", "红色花朵", "Wood", "自然"]) {
    expect(queryOmnidex(source, { ...emptyQuery(), q }).total).toBe(0);
  }
});
test("标签与文本、稀有度取交集", () => {
  const source = data();
  expect(
    queryOmnidex(source, {
      ...emptyQuery(),
      tags: ["11", "12", "13"],
      q: "huacai",

      rarities: ["2"],
    }).rows.map((row) => row.id),
  ).toEqual([1]);
  expect(queryOmnidex(source, { ...emptyQuery(), tags: ["11"], rarities: ["1"] }).total).toBe(0);
  for (const patch of [{ q: "不存在" }]) {
    expect(queryOmnidex(source, { ...emptyQuery(), tags: ["11"], ...patch }).total).toBe(0);
  }
  expect(queryOmnidex(source, emptyQuery()).groups.map((group) => group.key)).toEqual([
    "kinds",
    "rarities",
    "tags",
  ]);
});
test("父级按物品去重，计数只受搜索和其他组影响", () => {
  const source = data({
    id: 3,
    name: "花束",
    kind: "material",
    rarity: 1,
    description: null,
    image: null,
    tagIds: [1, 11],
  });
  const filtered = queryOmnidex(source, {
    ...emptyQuery(),
    kinds: ["material"],
    tags: ["11"],
  });
  expect(filtered.total).toBe(2);
  expect(filtered.groups.find((group) => group.key === "kinds")?.options[0].count).toBe(2);
  const result = queryOmnidex(source, { ...emptyQuery(), q: "花", tags: ["12"], rarities: ["1"] });
  expect(result.total).toBe(0);
  const tags = result.groups.find((group) => group.key === "tags")!;
  const rarities = result.groups.find((group) => group.key === "rarities")!;
  const options = flattenFilterOptions(tags.options);
  expect(options.find((option) => option.value === "1")?.count).toBe(1);
  expect(options.find((option) => option.value === "11")?.count).toBe(1);
  expect(options.find((option) => option.value === "12")?.count).toBe(0);
  expect(rarities.options.find((option) => option.value === "2")?.count).toBe(1);
  expect(rarities.options.find((option) => option.value === "1")?.count).toBe(0);
});
test("未知稀有度在升降序都排后", () => {
  const source = data();
  for (const sort of ["rarity-asc", "rarity-desc"] as const)
    expect(queryOmnidex(source, { ...emptyQuery(), sort }).rows.map((row) => row.id)).toEqual([
      1, 2,
    ]);
});

test("跨类型按自身区域负荷排序，收获物和缺少配置的家具始终排在数值之后", () => {
  const source = data(
    { id: 3, kind: "plant", plantType: "crop", name: "小麦" },
    { id: 4, kind: "cropPlant", name: "小麦株", harvestItemId: 3, areaLoad: 200 },
    { id: 5, kind: "furniture", name: "地板", areaLoad: null },
    { id: 6, kind: "dish", name: "菜肴", areaLoad: 75 },
    { id: 7, kind: "furniture", name: "零负荷家具", areaLoad: 0 },
  );
  const kinds = ["plant", "cropPlant", "furniture", "dish"];
  const ascending = queryOmnidex(
    source,
    omnidexSearchSchema.parse({ kinds, sort: "areaLoad-asc" }),
  );
  expect(ascending.rows.map((row) => [row.id, row.areaLoad])).toEqual([
    [7, 0],
    [6, 75],
    [4, 200],
    [3, undefined],
    [5, null],
  ]);
  const descending = queryOmnidex(
    source,
    omnidexSearchSchema.parse({ kinds, sort: "areaLoad-desc" }),
  );
  expect(descending.rows.map((row) => row.id)).toEqual([4, 6, 7, 3, 5]);
});

test.each([{ memberIds: [] }, { memberIds: null }])(
  "全部页的派生资料排除五类集合，成员为 $memberIds",
  ({ memberIds }) => {
    const groups = groupRecords(memberIds);
    const source = data(...groups);
    const result = queryOmnidex(source, emptyQuery());
    expect(result.rows.map((row) => row.id)).toEqual([1, 2]);
    expect(result.total).toBe(2);
    for (const group of groups) {
      for (const q of [String(group.id), group.name, group.description])
        expect(queryOmnidex(source, { ...emptyQuery(), q }).total).toBe(0);
    }
  },
);

test("只有集合时结果为空，动态筛选排除集合属性及空稀有度", () => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(catalog, gameplayTags, ...groupRecords(null));
  const source = browseFixture(
    createOmnidexIndex(catalog, imageIndexFixture(catalog), gameplayTags),
  );
  expect(queryOmnidex(source, emptyQuery())).toMatchObject({ rows: [], total: 0 });
  const groups = filterGroups(source);
  expect(groups.find((group) => group.key === "rarities")?.options).not.toContainEqual({
    value: "__missing",
    label: "未提供",
  });
});

test("外观、种子和成长阶段可按名称和类别查找", () => {
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [plantItemFixture({ id: 10, name: "植株" })],
      series: [],
      seeds: [plantSeedFixture({ id: 20, name: "种子", plantIds: [10] })],
    }),
  });
  addFixtureRecords(catalog, gameplayTags, {
    id: 30,
    name: "发型",
    description: null,
    rarity: null,
    image: null,
    kind: "appearance",
    hairstyle: true,
  });
  const source = browseFixture(
    createOmnidexIndex(catalog, imageIndexFixture(catalog), gameplayTags),
  );
  expect(queryOmnidex(source, emptyQuery()).rows.map((row) => row.id)).toEqual([10, 20, 30, 1010]);
  expect(queryOmnidex(source, { ...emptyQuery(), q: "植株" }).rows.map((row) => row.id)).toEqual([
    10, 1010,
  ]);
  for (const [q, id] of [
    ["种子", 20],
    ["发型", 30],
  ] as const)
    expect(queryOmnidex(source, { ...emptyQuery(), q }).rows.map((row) => row.id)).toEqual([id]);
});

test("卡片、图纸按自身类型和标签筛选，跳转对应章节", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push({ id: 1, internalName: "卡片", parentId: null, displayName: "卡片" });
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 1, kind: "appearance", name: "短发", image: { assetId: "hair", variant: "icon" } },
    {
      id: 2,
      kind: "appearanceUnlockCard",
      name: "外观解锁卡",
      unlocksAppearanceId: 1,
      front: null,
      tagIds: [1],
    },
    { id: 3, kind: "neighborHouseBlueprint", name: "小屋图纸" },
    { id: 4, kind: "material", name: "木材" },
  );
  const index = createOmnidexIndex(catalog, imageIndexFixture(catalog), gameplayTags);
  const source = restoreOmnidexBrowse(projectOmnidexBrowse(index, new Map([[3, 42]])));
  const result = queryOmnidex(source, {
    ...emptyQuery(),
    kinds: ["neighborHouseBlueprint", "appearanceUnlockCard"],
  });
  expect(queryOmnidex(source, { ...emptyQuery(), q: "短发" }).rows.map((row) => row.id)).toEqual([
    1, 2,
  ]);
  expect(result.rows.map(itemLocation)).toMatchObject([
    { to: "/omnidex/$id", params: { id: "1" }, hash: "appearance-unlock-cards" },
    { to: "/neighbors/$id", params: { id: "42" }, hash: "house" },
  ]);
  expect(queryOmnidex(source, { ...emptyQuery(), tags: ["1"] }).rows.map((row) => row.id)).toEqual([
    2,
  ]);
  expect(result.groups[0].options.map(({ value, count }) => [value, count])).toEqual([
    ["appearance", 1],
    ["appearanceUnlockCard", 1],
    ["neighborHouseBlueprint", 1],
    ["material", 1],
  ]);
});

test("友邻服饰进入全部页搜索", () => {
  const source = data({
    id: 40,
    name: "云果手套",
    description: "友邻服饰",
    rarity: 1,
    image: null,
    kind: "neighborOutfit",
    slotId: 6,
    slotName: "手套",
    neighborId: 1010,
    playerItemId: null,
    modelPaths: { small: null, medium: "NpcOutfits/Medium/40", big: null },
  });
  expect(queryOmnidex(source, { ...emptyQuery(), q: "云果" }).rows.map((row) => row.id)).toEqual([
    40,
  ]);
  expect(
    queryOmnidex(source, { ...emptyQuery(), q: "云果手套" }).rows.map((row) => row.id),
  ).toEqual([40]);
});

test("列表投影自动纳入有引用的新分支，忽略未使用和未知的筛选值", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    { id: 1, internalName: "颜色", parentId: null, displayName: "颜色" },
    { id: 2, internalName: "食材_红色", parentId: 1, displayName: "红色" },
    { id: 3, internalName: "未使用", parentId: 1, displayName: "未使用" },
    { id: 4, internalName: "饮食", parentId: null, displayName: "饮食" },
    { id: 5, internalName: "食材_杯", parentId: 4, displayName: "杯" },
  );
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      id: 1,
      name: "红杯",
      description: null,
      rarity: null,
      image: null,
      kind: "material",
      category: null,
      tagIds: [2, 5],
    },
    {
      id: 2,
      name: "空标签",
      description: null,
      rarity: null,
      image: null,
      kind: "material",
      category: null,
      tagIds: [],
    },
  );
  const source = browseFixture(
    createOmnidexIndex(catalog, imageIndexFixture(catalog), gameplayTags),
  );
  const tagGroup = filterGroups(source).find((group) => group.key === "tags")!;
  const options = flattenFilterOptions(tagGroup.options);
  expect(options.map((option) => option.value)).toEqual(["1", "2", "4", "5"]);
  expect(options[1]).toMatchObject({ label: "红色", chipLabel: "颜色 / 红色" });
  expect(source.tags.acceptSelection(["1", "2", "3", "5", "999"])).toEqual(["1", "2", "5"]);
  expect(options[3]).toMatchObject({ label: "杯", chipLabel: "饮食 / 杯" });
  expect(
    queryOmnidex(source, { ...emptyQuery(), tags: ["4", "5"] }).rows.map((row) => row.id),
  ).toEqual([1]);
});

test("标签路径生成可移除摘要并忽略未知标签", () => {
  const source = data(),
    query = omnidexSearchSchema.parse({
      tags: ["1", "11", "999"],
    }),
    groups = filterGroups(source);
  const removed: { key: string; values: string[] }[] = [];
  const chips = listFilterChips(groups, query, (key, values) => removed.push({ key, values }));
  expect(chips.map((chip) => chip.label)).toEqual(["标签：颜色", "标签：颜色 / 红色花朵"]);
  chips[0]!.remove();
  expect(removed).toEqual([{ key: "tags", values: ["11", "999"] }]);
  expect(queryOmnidex(source, query).total).toBe(1);
  expect(queryOmnidex(source, { ...query, tagMode: "or" }).rows.map((row) => row.id)).toEqual([1]);
  expect(listFilterChips(groups, emptyQuery(), () => {})).toEqual([]);
});
