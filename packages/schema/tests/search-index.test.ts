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
  dataset.vignettes.templates[0]!.aliases = ["微风花丛地"];
  expect(buildSearchIndex(dataset).at(-1)).toMatchObject({
    name: "Breezy Flowerbed",
    aliases: ["微风花丛地"],
  });
});

test("卡片各自可搜索，同一产物可以关联多张卡，无有效详情的目标不生成记录", () => {
  const dataset = datasetFixture();
  const craftingRecipe = { productItemId: 1, craftingMaterials: null };
  const front = { background: null };
  dataset.catalog.items.push(
    {
      ...material(1),
      kind: "furniture",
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
      overviewOnly: true,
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
