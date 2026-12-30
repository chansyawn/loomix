import { expect, test } from "vite-plus/test";
import { addFixtureRecords, catalogFixture, imageIndexFixture } from "../data/fixture";
import { omnidexDetailFixture } from "../data/fixture";
import { entryOverview } from "./entry-overview";
import { giftPreferenceGroup } from "./item-relation-presentation";
import { overviewFieldGroups } from "./overview-fields";

test("所属集合优先展示自身图，只有植物使用代表图，无图的集合保留名称链接", () => {
  const { catalog, gameplayTags } = catalogFixture();
  const memberImage = { assetId: "member.webp", variant: "icon" };
  const cover = { assetId: "cover.webp", variant: "icon" };
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 1, name: "番茄", kind: "plant", image: memberImage },
    { id: 2, name: "炒鲜蔬", kind: "dish", image: memberImage },
    { id: 3, name: "无图植物", kind: "plant" },
    { id: 10, name: "番茄", memberKind: "plant", memberIds: [1] },
    { id: 11, name: "有封面的作物", memberKind: "plant", memberIds: [1], image: cover },
    { id: 12, name: "炒菜", memberKind: "dish", memberIds: [2] },
    { id: 13, name: "有封面的菜肴", memberKind: "dish", memberIds: [2], image: cover },
    { id: 14, name: "无图系列", memberKind: "plant", memberIds: [3] },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const memberships = (id: number) => {
    const overview = entryOverview(data, data.index.byId.get(id)!);
    return overviewFieldGroups(overview, { sections: [] })[0].fields.find(
      (field) => field.label === "所属系列",
    );
  };
  expect(memberships(1)).toMatchObject({
    value: [
      { key: 10, image: "member.webp" },
      { key: 11, image: "cover.webp" },
    ],
  });
  expect(memberships(2)).toMatchObject({
    value: [
      {
        name: "炒菜",
        image: undefined,
        destination: { to: "/omnidex/$id", params: { id: "12" } },
      },
      { key: 13, image: "cover.webp" },
    ],
  });
  expect(memberships(3)).toMatchObject({
    value: [{ key: 14, image: undefined }],
  });
});

function tag(
  id: number,
  internalName: string,
  parentId: number | null = null,
  displayName: string | null = internalName,
) {
  return { id, internalName, parentId, displayName };
}

test("筛选标签保留跨分支的同名直接引用，排除未直接引用的祖先", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    tag(1, "家具"),
    tag(2, "起居", 1, "基础家具"),
    tag(3, "座椅", 2),
    tag(4, "单人椅", 3),
    tag(5, "尺寸"),
    tag(6, "尺寸_1_1", 5, "尺寸：1×1"),
    tag(7, "新增分支"),
    tag(8, "同名标签", 7, "单人椅"),
  );
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      id: 31,
      kind: "furniture",
      name: "方凳",
      size: { width: 1, depth: 1 },
      tagIds: [1, 3, 4, 6, 8],
    },
    { id: 32, kind: "furniture", name: "长凳", size: { width: 1, depth: 2 }, tagIds: [6] },
    { id: 33, memberKind: "furniture", name: "套组", memberIds: [31, 32] },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const overview = (id: number) => entryOverview(data, data.index.byId.get(id)!);
  expect(overview(31)).toMatchObject({
    detailTags: { furnitureType: [{ id: 4 }], furnitureSize: [{ id: 6, name: "1.0x1.0" }] },
    otherTags: [{ id: 1 }, { id: 3 }, { id: 8, name: "单人椅" }],
  });
  expect(overview(32)).toMatchObject({
    detailTags: { furnitureSize: [] },
    otherTags: [{ id: 6 }],
  });
  const fields = overviewFieldGroups(overview(31), { sections: [] });
  expect(fields.at(-1)?.fields.at(-1)).toMatchObject({
    label: "其他标签",
    value: [{ key: 1 }, { key: 3 }, { key: 8, name: "单人椅" }],
  });
  expect(overview(33)).toMatchObject({
    tagGroups: [],
    otherTags: [],
    detailTags: { furnitureType: [], furnitureSize: [] },
  });
});

test("分类、原料特征与风味不重复出现，剩余筛选链接保留原顺序", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    tag(1, "食物"),
    tag(2, "食品分类", 1),
    tag(3, "甜点", 2),
    tag(4, "容器类型", 1),
    tag(5, "容器_杯", 4),
    tag(6, "烹饪原料"),
    tag(7, "含水果", 6),
    tag(8, "产区分类"),
    tag(9, "禾夏风味", 8),
  );
  addFixtureRecords(catalog, gameplayTags, {
    id: 31,
    kind: "dish",
    name: "苹果冰",
    tagIds: [1, 7, 3, 9, 5],
  });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const overview = entryOverview(data, data.index.byId.get(31)!);
  expect(overview.tagGroups).toMatchObject([
    { label: "食品分类", tags: [{ id: 3 }] },
    { label: "原料特征", tags: [{ id: 7 }] },
  ]);
  expect(overview.detailTags.origin).toMatchObject([{ name: "禾夏风味", filterable: true }]);
  const effects = {
    title: "食用效果",
    fields: [{ kind: "text" as const, label: "基础效果", value: "恢复体力" }],
  };
  const preferences = giftPreferenceGroup([
    {
      level: "favor",
      name: "好感",
      neighbors: [{ id: 1, name: "蛮蛮", avatar: null, specified: false, tags: ["含水果"] }],
    },
  ]);
  const groups = overviewFieldGroups(
    overview,
    { sections: [], resultFields: effects.fields },
    { giftPreferences: preferences },
  );
  expect(groups).toMatchObject([
    { title: "基础信息", fields: [{ label: "原料特征" }, ...effects.fields] },
    {
      title: "关联条目",
      anchor: "gift-preferences",
      fields: [
        {
          kind: "content",
          label: "好感",
          anchor: "gift-favor",
        },
        { label: "其他标签" },
      ],
    },
  ]);
  expect(groups.at(-1)?.fields.at(-1)).toMatchObject({
    kind: "tags",
    label: "其他标签",
    value: [
      { name: "食物", destination: { to: "/omnidex", search: { tags: ["1"] } } },
      { name: "容器_杯", destination: { to: "/omnidex", search: { tags: ["5"] } } },
    ],
  });
});

test("食材浏览保留祖先入口，筛选标签只链接全部页可筛选的直接标签，空值时隐藏字段", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    tag(1, "食材"),
    tag(2, "食材_素菜", 1),
    tag(3, "食材_水果", 2),
    tag(4, "缺名标签", null, null),
  );
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 31, kind: "plant", name: "苹果", tagIds: [3] },
    { id: 32, kind: "plant", name: "花", tagIds: [4] },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const groups = (id: number) =>
    overviewFieldGroups(entryOverview(data, data.index.byId.get(id)!), {
      sections: [],
    });
  expect(groups(31)).toMatchObject([
    {
      title: "关联条目",
      fields: [
        {
          label: "食材标签",
          value: [
            { key: 2, destination: { to: "/dishes" } },
            { key: 3, destination: { to: "/dishes" } },
          ],
        },
        { label: "其他标签", value: [{ key: 3, destination: { to: "/omnidex" } }] },
      ],
    },
  ]);
  expect(groups(32)).toEqual([]);
});

test("两组同名标签各自取最近可区分的可见上级，保留原顺序和筛选身份", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    tag(1, "作物"),
    tag(2, "作物水果", 1, "水果"),
    tag(3, "作物瓜", 2, "瓜"),
    tag(4, "素食"),
    tag(5, "素食水果", 4, "水果"),
    tag(6, "素食瓜", 5, "瓜"),
    tag(7, "未补齐的上级", 5),
    tag(8, "食材苹果", 7, "苹果"),
    tag(9, "作物苹果", 2, "苹果"),
    tag(10, "普通"),
    tag(45, "虚拟道具", null, "普通"),
  );
  addFixtureRecords(catalog, gameplayTags, {
    id: 31,
    kind: "plant",
    name: "水果",
    tagIds: [3, 6, 8, 9, 10, 45, 3],
  });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags, {
    publicTagIds: new Set([1, 2, 3, 4, 5, 6, 8, 9, 10, 45]),
  });
  const overview = entryOverview(data, data.index.byId.get(31)!);
  const fields = overviewFieldGroups(overview, { sections: [] });
  expect(fields.at(-1)?.fields.at(-1)).toMatchObject({
    label: "其他标签",
    value: [
      { key: 3, name: "作物 · 瓜", destination: { search: { tags: ["3"] } } },
      { key: 6, name: "素食 · 瓜", destination: { search: { tags: ["6"] } } },
      { key: 8, name: "素食 · 苹果", destination: { search: { tags: ["8"] } } },
      { key: 9, name: "作物 · 苹果", destination: { search: { tags: ["9"] } } },
      { key: 10, name: "普通", destination: { search: { tags: ["10"] } } },
    ],
  });
});

test("食材大类和子类同名时保留两种查询，与单独出现的大类区分", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    tag(1, "食材"),
    tag(2, "食材_荤菜", 1, "肉"),
    tag(3, "食材_肉", 2, "肉"),
    tag(4, "食材_鱼", 2, "鱼"),
  );
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 31, kind: "plant", name: "食材甲", tagIds: [3] },
    { id: 32, kind: "plant", name: "食材乙", tagIds: [4] },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const tags = (id: number) => entryOverview(data, data.index.byId.get(id)!);
  expect(overviewFieldGroups(tags(31), { sections: [] })[0].fields[0]).toMatchObject({
    label: "食材标签",
    value: [
      { key: 2, name: "肉（大类）", destination: { search: { ingredientCategories: ["2"] } } },
      { key: 3, name: "肉（子类）", destination: { search: { ingredientCategories: ["3"] } } },
    ],
  });
  expect(tags(32).ingredientTags.map((tag) => tag.name)).toEqual(["肉", "鱼"]);
});

test("其他标签父子同名时不重复使用同一上级作说明", () => {
  const { catalog, gameplayTags } = catalogFixture();
  gameplayTags.tags.push(
    tag(1, "日用品"),
    tag(2, "日用装饰", 1, "装饰"),
    tag(3, "摆件", 2, "装饰"),
  );
  addFixtureRecords(catalog, gameplayTags, { id: 31, kind: "plant", name: "盆景", tagIds: [2, 3] });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  expect(entryOverview(data, data.index.byId.get(31)!).otherTags).toMatchObject([
    { id: 2, name: "装饰（大类）" },
    { id: 3, name: "装饰（子类）" },
  ]);
});
