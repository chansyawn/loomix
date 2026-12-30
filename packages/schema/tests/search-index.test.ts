import { expect, test } from "vite-plus/test";
import { buildSearchIndex, SearchIndexSchema } from "../src/website-resources/search-index.ts";
import { datasetFixture, dish, material, neighbor, vignette } from "./fixture.ts";

test("领域记录共用数字 ID，保留昵称与本地化名称，排除无落点引用", () => {
  const dataset = datasetFixture();
  const person = neighbor(1);
  person.profile.nickname = "阿蛮";
  person.profile.englishName = "Manna";
  dataset.neighbors.neighbors.push(person);
  dataset.catalog.items.push(material(1), {
    kind: "reference",
    id: 2,
    name: "引用",
    description: null,
    image: null,
  });
  dataset.vignettes.templates.push(vignette(1));
  const records = buildSearchIndex(dataset);
  expect(records.map(({ kind, id }) => [kind, id])).toEqual([
    ["item", 1],
    ["neighbor", 1],
    ["vignette", 1],
  ]);
  expect(records[1]?.aliases).toEqual(["阿蛮", "Manna"]);
  expect(records[0]).toMatchObject({ itemKind: "material" });
  dataset.context.locale = "en";
  dataset.vignettes.templates[0]!.name = "Breezy Flowerbed";
  expect(buildSearchIndex(dataset).at(-1)).toEqual({
    kind: "vignette",
    id: 1,
    name: "Breezy Flowerbed",
  });
});

test("房屋图纸按升级需求定位友邻，缺失或歧义时拒绝生成链接", () => {
  const dataset = datasetFixture();
  dataset.catalog.items.push({ ...material(1), kind: "neighborHouseBlueprint" });
  expect(() => buildSearchIndex(dataset)).toThrow("房屋图纸缺少友邻");
  const owner = neighbor(42);
  owner.house = {
    stages: [
      {
        id: 10,
        level: 2,
        name: "小屋",
        description: null,
        image: null,
        upgrade: {
          blueprint: { itemId: 1, quantity: 1 },
          materials: [{ itemId: 2, quantity: 1 }],
        },
      },
    ],
  };
  dataset.neighbors.neighbors.push(owner);
  expect(SearchIndexSchema.parse(buildSearchIndex(dataset))).toContainEqual(
    expect.objectContaining({ kind: "blueprint", id: 1, neighborId: 42 }),
  );
  dataset.neighbors.neighbors.push({ ...owner, id: 43 });
  expect(() => buildSearchIndex(dataset)).toThrow("房屋图纸对应多个友邻");
});

test("卡片各自可搜索，同一产物可以关联多张卡，无有效详情的目标不生成记录", () => {
  const dataset = datasetFixture();
  const craftingRecipe = { productItemId: 1, craftingMaterials: null };
  const front = { background: null };
  dataset.catalog.items.push(
    {
      ...material(1),
      kind: "furniture",
      areaLoad: null,
      name: "木椅",
      furnitureType: null,

      size: null,
    },
    {
      ...material(2),
      kind: "inspoCard",
      name: "创想卡：木椅",
      craftingRecipe,
      front,
      inspoBoxId: null,
    },
    {
      ...material(3),
      kind: "inspoCard",
      name: "限定木椅",
      craftingRecipe,
      front,
      inspoBoxId: null,
    },
    {
      ...material(4),
      kind: "inspoCard",
      name: "错误目标",
      craftingRecipe: { ...craftingRecipe, productItemId: 1_000 },
      front,
      inspoBoxId: null,
    },
    { ...material(5), kind: "appearance", name: "马尾" },
    {
      ...material(6),
      kind: "appearanceUnlockCard",
      name: "发型：马尾",
      front: null,
      unlocksAppearanceId: 5,
    },
    {
      ...dish(7),
      name: "粥",
      cookingRecipe: {
        cookwareId: null,
        difficultyId: null,
        cookware: null,
        difficulty: null,
        tastes: null,
        unlockCondition: null,
        chanceSource: null,
        slots: [],
      },
    },
    {
      ...material(8),
      kind: "cookingRecipeItem",
      name: "菜谱：粥",
      dishId: 7,
      front: { background: { assetId: "recipe", variant: "card-background" } },
    },
  );
  const rows = SearchIndexSchema.parse(buildSearchIndex(dataset));
  expect(rows.filter((row) => row.kind === "card")).toMatchObject([
    { id: 2, cardKind: "inspoCard", targetId: 1, aliases: ["木椅"] },
    { id: 3, cardKind: "inspoCard", targetId: 1, aliases: ["木椅"] },
    {
      id: 6,
      cardKind: "appearanceUnlockCard",
      targetId: 5,
      aliases: ["马尾"],
    },
    { id: 8, cardKind: "cookingRecipeItem", targetId: 7, aliases: ["粥"] },
  ]);
  expect(rows.find((row) => row.id === 1)).toEqual({
    id: 1,
    kind: "item",
    itemKind: "furniture",
    name: "木椅",
  });
});

test("获取提示的身份和同文译名不会进入名称搜索或改变条目身份", () => {
  const dataset = datasetFixture();
  const item = material(43001);
  dataset.catalog.items.push(item);
  const original = buildSearchIndex(dataset);
  const label = "Ricerca sulla spiaggia";
  dataset.catalog.items = [
    {
      ...item,
      acquisitionHints: [
        { sourceId: 105, label },
        { sourceId: 113, label },
      ],
    },
  ];
  expect(buildSearchIndex(dataset)).toEqual(original);
});
