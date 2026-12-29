import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { expect, test } from "vite-plus/test";
import { createImageResolver } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { emptyHairDyeing, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { buildHairDyeingData } from "./model";
import { candidateShades, flowerDyeingResults, flowerDyeingUses } from "./query";
import { dyeingSearchFor, dyeingSearchSchema, flowerDyeingLocation } from "./search";
import {
  chooseFlower,
  chooseRecipe,
  defaultDyeSelection,
  flowerChoices,
  recipeForFlowers,
  recipeKey,
  recipeTags,
  restoreDyeSelection,
} from "./selection";

const group = (id: number, name: string): HairDyeing["colorGroups"][number] => ({
  id,
  name,
  colorBlockIds: [1],
  displayColor: [0, 0, 0, 255],
  icon: null,
  unlock: { mode: "full", sort: id, flowerMatchEnabled: true, unlockCost: null, dyeCost: null },
});
const rule = (
  id: number,
  groupId: number,
  singleTag: string,
  pairTags: [string, string] | null,
): HairDyeing["flowerRules"][number] => ({
  id,
  groupId,
  singleTag,
  pairTags,
  outputTag: singleTag,
});
const rules: HairDyeing = {
  ...emptyHairDyeing(),
  flowerCosts: [
    { rarity: 0, quantity: 30 },
    { rarity: 1, quantity: 3 },
    { rarity: 2, quantity: 2 },
    { rarity: 3, quantity: 1 },
  ],
  flowerInputs: [
    { itemId: 1, colorTags: ["红色", "黑色"] },
    { itemId: 2, colorTags: ["紫色"] },
    { itemId: 3, colorTags: ["黄色"] },
    { itemId: 4, colorTags: ["绿色"] },
  ],
  flowerRules: [
    rule(1, 1, "紫色", ["红色", "黑色"]),
    rule(2, 2, "黑色", ["紫色", "黄色"]),
    rule(3, 2, "黑色", ["绿色", "紫色"]),
    rule(4, 3, "绿色", ["黄色", "黄色"]),
    rule(5, 1, "黄色", null),
  ],
  colorGroups: [
    { ...group(1, "紫色系"), colorBlockIds: [2, 1] },
    group(2, "黑色系"),
    group(3, "绿色系"),
  ],
  colorBlocks: [
    { id: 1, displayColor: [1, 2, 3, 255], visualKind: "tint", icon: null },
    { id: 2, displayColor: [123, 101, 159, 255], visualKind: "tint", icon: null },
  ],
};
const iconHash = "a".repeat(64);
const iconFile = `assets/${iconHash}.webp`;
const resolveImage = createImageResolver({
  images: [
    {
      assetId: "flower-1",
      variant: "icon",
      file: iconFile,
      sha256: iconHash,
      bytes: 10,
      width: 32,
      height: 32,
    },
  ],
});
const catalog = {
  items: ["黑绒百合", "紫霞百合", "黄花", "绿花"].map((name, index) => ({
    id: index + 1,
    name,
    kind: "plant" as const,
    category: "花",
    description: null,
    rarity: [2, 0, null, 2][index],
    image: { assetId: `flower-${index + 1}`, variant: "icon" as const },
    tagIds: [],
    flowerColorTagIds: null,
    acquisitionHints: null,
    fruitItemId: null,
  })),
  collections: [
    {
      id: 10,
      name: "百合",
      memberKind: "plant",
      memberIds: [1, 2, 2],
      image: null,
      description: null,
      rarity: null,
      flowerBreeding: null,
      completionRewards: [],
    },
  ],
} satisfies Pick<Catalog, "items" | "collections">;
const tags = createGameplayTagIndex(
  ["紫色", "绿色", "黄色", "黑色", "蓝色", "红色"].map((name, index) => ({
    id: index + 1,
    internalName: name,
    displayName: name,
    parentId: null,
  })),
);
const dyeing = buildHairDyeingData(rules, catalog, resolveImage, tags);
const lily = dyeing.flowersById.get(1)!;
const purple = dyeing.flowersById.get(2)!;
const yellow = dyeing.flowersById.get(3)!;
const green = dyeing.flowersById.get(4)!;

test("染发链接还原查法、花位顺序和单花，默认配方省略花材", () => {
  const initial = defaultDyeSelection(dyeing)!;
  expect(dyeingSearchFor("color", initial, initial)).toEqual({ view: "color", flowers: [] });
  for (const flowers of [[purple.id, green.id], [green.id, purple.id], [purple.id]]) {
    const search = dyeingSearchSchema.parse({ view: "flower", flowers });
    const selection = restoreDyeSelection(dyeing, search.flowers, initial);
    expect(dyeingSearchFor(search.view, selection, initial)).toEqual({ view: "flower", flowers });
    expect(selection.recipe).toEqual(recipeForFlowers(dyeing, selection.first, selection.second));
  }
});

test("染发丢弃未知或重复鲜花，无法配对时保留可用的单花", () => {
  const initial = defaultDyeSelection(dyeing)!;
  const search = dyeingSearchSchema.parse({
    view: "unknown",
    flowers: [null, -1, 999, purple.id, false, purple.id, 2.5],
  });
  expect(search).toEqual({ view: "color", flowers: [999, purple.id] });
  expect(restoreDyeSelection(dyeing, search.flowers, initial)).toMatchObject({
    first: purple,
    second: undefined,
  });
  expect(restoreDyeSelection(dyeing, [green.id, yellow.id], initial)).toMatchObject({
    first: green,
    second: undefined,
  });
  expect(restoreDyeSelection(dyeing, [999], initial)).toBe(initial);
});

test("从鲜花详情按花查配方，优先单花，仅能搭配时仍把当前花放在第一位", () => {
  const pairOnly = buildHairDyeingData(
    { ...rules, flowerRules: rules.flowerRules.filter((rule) => rule.singleTag !== "绿色") },
    catalog,
    resolveImage,
    tags,
  );
  for (const data of [dyeing, pairOnly]) {
    const { results } = flowerDyeingUses(data, green.id)!;
    const location = flowerDyeingLocation(green.id, results);
    expect(location.to).toBe("/hair-dyeing");
    const search = dyeingSearchSchema.parse(location.search);
    expect(search.view).toBe("flower");
    const selection = restoreDyeSelection(data, search.flowers, defaultDyeSelection(data)!);
    expect(selection.first.id).toBe(green.id);
    expect(selection.second?.id).toBe(data === dyeing ? undefined : lily.id);
  }
});

test("按花名或本地化匹配色搜索，不能搭配的鲜花排在最后", () => {
  const localized = { ...dyeing, colorLabels: new Map(dyeing.colorLabels).set("紫色", "Violet") };
  expect(flowerChoices(localized, "violet", green).map(({ flower }) => flower.id)).toEqual([1, 2]);
  expect(flowerChoices(localized, "黑绒", green)).toEqual([{ flower: lily, disabled: false }]);
  expect(flowerChoices(dyeing, "未收录", green)).toEqual([]);
  expect(flowerChoices(dyeing, "", lily)).toEqual([
    { flower: yellow, disabled: false },
    { flower: green, disabled: false },
    { flower: lily, disabled: true },
    { flower: purple, disabled: true },
  ]);
});

test("按结果色系选择搭配时，候选鲜花和详情里列出的结果一致", () => {
  for (const flower of dyeing.flowersById.values()) {
    for (const { group, partners } of flowerDyeingResults(dyeing, flower)) {
      const choices = flowerChoices(dyeing, "", flower, group.id);
      expect(choices.map(({ flower }) => flower.id)).toEqual(
        partners.flatMap(({ flowers }) => flowers.map(({ id }) => id)),
      );
      expect(choices.every(({ disabled }) => !disabled)).toBe(true);
    }
  }
});

test("每种鲜花按品质单独计算用量，未知品质不推测数量", () => {
  expect([lily, purple, yellow, green].map((flower) => flower.quantity)).toEqual([
    2,
    30,
    undefined,
    2,
  ]);
  const flowerCosts = [
    { rarity: 0, quantity: 28 },
    { rarity: 2, quantity: 7 },
  ];
  const updated = buildHairDyeingData({ ...rules, flowerCosts }, catalog, resolveImage, tags);
  expect(updated.flowerCosts).toEqual(flowerCosts);
  const details = flowerDyeingUses(updated, green.id)!;
  expect(details.quantity).toBe(7);
  expect(
    details.results.flatMap((result) =>
      result.partners.flatMap((group) => group.flowers.map((f) => [f.id, f.quantity])),
    ),
  ).toEqual([
    [lily.id, 7],
    [purple.id, 28],
  ]);
  expect(flowerDyeingUses(updated, yellow.id)!.quantity).toBeUndefined();
});

test("花材链接使用花朵自己的图鉴 ID，候选省略未收录条目", () => {
  const data = buildHairDyeingData(
    rules,
    {
      ...catalog,
      items: [
        catalog.items[0],
        { id: 2, name: "紫霞百合", kind: "reference", description: null, image: null },
      ],
    },
    resolveImage,
    tags,
  );
  const flowers = data.flowersByColor.get("紫色")!;
  expect(flowers.map(({ id }) => id)).toEqual([1]);
  const [lily] = flowers;
  expect(relatedItemLocation(lily)).toMatchObject({ to: "/omnidex/$id", params: { id: "1" } });
  expect(data.flowersByColor.has("黄色")).toBe(false);
});

test("无法折算匹配色的双色花不会产生候选或详情结果", () => {
  const unmatched = buildHairDyeingData(
    { ...rules, flowerInputs: [{ itemId: 1, colorTags: ["蓝色", "绿色"] }] },
    catalog,
    resolveImage,
    tags,
  );
  expect(unmatched.colors).toEqual([]);
  expect(flowerDyeingUses(unmatched, 1)).toBeNull();
});

test("索引只展示有可用配方的色系，保留双花独有的结果和色卡顺序", () => {
  expect(dyeing.colors).toEqual(["黄色", "紫色", "绿色"]);
  expect(dyeing.targets.map(({ id }) => id)).toEqual([1, 3, 2]);
  expect(dyeing.targets[0].swatches).toEqual([
    { id: 2, color: "#7B659F" },
    { id: 1, color: "#010203" },
  ]);
  const blackRecipes = dyeing.availableRecipes.filter(({ group }) => group.id === 2);
  expect(blackRecipes.map((recipe) => recipeTags(recipe))).toEqual([
    ["黄色", "紫色"],
    ["紫色", "绿色"],
  ]);
  expect(new Set(dyeing.availableRecipes.map(recipeKey)).size).toBe(dyeing.availableRecipes.length);
  expect(
    buildHairDyeingData({ ...rules, flowerInputs: [] }, catalog, resolveImage, tags).targets,
  ).toEqual([]);
});

test("候选发色按感知明度由浅到深展示，同明度保留原顺序，不改动色系数据", () => {
  const swatches = [
    { id: 1, color: "#808080" },
    { id: 2, color: "#0000FF" },
    { id: 3, color: "#FF0000" },
    { id: 4, color: "#808080" },
    { id: 5, color: "#00FF00" },
  ];
  const target = { ...dyeing.targets[0], swatches };
  expect(candidateShades(target).map(({ id }) => id)).toEqual([5, 3, 1, 4, 2]);
  expect(target.swatches.map(({ id }) => id)).toEqual([1, 2, 3, 4, 5]);
  expect(candidateShades({ ...target, swatches: [] })).toEqual([]);
});

test("新出现的匹配色自动加入可选鲜花和单花配方", () => {
  const updated = buildHairDyeingData(
    { ...rules, flowerInputs: [...rules.flowerInputs, { itemId: 5, colorTags: ["黑色"] }] },
    {
      items: [...catalog.items, { ...catalog.items[0], id: 5, name: "黑花", image: null }],
      collections: [],
    },
    resolveImage,
    tags,
  );
  expect(updated.colors).toEqual(["黄色", "紫色", "绿色", "黑色"]);
  expect(recipeForFlowers(updated, updated.flowersById.get(5)!)).toMatchObject({
    kind: "single",
    group: { id: 2 },
  });
});

test("反查和详情按色系合并搭配，同一匹配色下保留跨品质的选择", () => {
  const uses = flowerDyeingUses(dyeing, lily.id)!;
  expect(uses.tag).toBe("紫色");
  expect(uses.results).toMatchObject([
    { group: { id: 1 }, single: true, partners: [] },
    {
      group: { id: 2 },
      single: false,
      partners: [
        { tag: "黄色", flowers: [{ id: 3 }] },
        { tag: "绿色", flowers: [{ id: 4 }] },
      ],
    },
  ]);
  expect(
    flowerDyeingResults(dyeing, green)[1].partners[0].flowers.map(({ rarity }) => rarity),
  ).toEqual([2, 0]);
  expect(flowerDyeingUses(dyeing, 99)).toBeNull();
});

test("先后顺序不影响命中，缺少规则、重复鲜花和没有足够花材的配方不能选", () => {
  expect(recipeForFlowers(dyeing, lily, yellow)).toEqual(recipeForFlowers(dyeing, yellow, lily));
  expect(recipeForFlowers(dyeing, green, purple)?.group.id).toBe(2);
  expect(recipeForFlowers(dyeing, green, yellow)).toBeUndefined();
  expect(recipeForFlowers(dyeing, lily, purple)).toBeUndefined();
  expect(recipeForFlowers(dyeing, yellow, { ...yellow })).toBeUndefined();
  expect(dyeing.availableRecipes.every(({ count }) => count > 0)).toBe(true);
});

test("从单花加减第二种鲜花，选错位置不会清除已有配方", () => {
  const single = chooseRecipe(dyeing, recipeForFlowers(dyeing, lily)!);
  const pair = chooseFlower(dyeing, single, "second", green);
  expect(pair).toMatchObject({ first: lily, second: green, recipe: { group: { id: 2 } } });
  expect(chooseFlower(dyeing, pair, "first", green)).toBe(pair);
  expect(chooseFlower(dyeing, pair, "second", purple)).toBe(pair);
  expect(chooseFlower(dyeing, pair, "second", undefined)).toMatchObject({
    first: lily,
    second: undefined,
    recipe: single.recipe,
  });
});

test("从鲜花返回色系时记住配方和偏好的花种，适配资源解码后不同的对象引用", () => {
  const data = { ...dyeing, flowersByColor: structuredClone(dyeing.flowersByColor) };
  const initial = chooseRecipe(data, recipeForFlowers(data, lily)!);
  const first = chooseFlower(data, initial, "first", purple);
  const pair = chooseFlower(data, first, "second", yellow);
  const another = chooseRecipe(data, recipeForFlowers(data, green)!, pair);
  const restored = chooseRecipe(data, another.recipes.get(2)!, another);
  expect(restored.recipe).toEqual(pair.recipe);
  expect(recipeTags(pair.recipe, pair.first.tag)).toEqual(["紫色", "黄色"]);
  expect(recipeKey(pair.recipe)).toBe(recipeKey(restored.recipe));
  expect([restored.first.id, restored.second?.id]).toEqual([yellow.id, purple.id]);
  expect(chooseRecipe(data, pair.recipe, pair)).toMatchObject({ first: purple, second: yellow });
});

test("若规则明确允许同色双花，两栏仍必须是不同鲜花，单花和双花共用色系", () => {
  const data = buildHairDyeingData(
    { ...rules, flowerRules: [...rules.flowerRules, rule(6, 1, "紫色", ["紫色", "紫色"])] },
    catalog,
    resolveImage,
    tags,
  );
  const recipe = recipeForFlowers(data, lily, purple)!;
  expect(recipe.count).toBe(1);
  const selected = chooseRecipe(data, recipe);
  expect([selected.first.id, selected.second?.id]).toEqual([1, 2]);
  expect(chooseFlower(data, selected, "second", lily)).toBe(selected);
  expect(flowerDyeingResults(data, lily)[0]).toMatchObject({
    single: true,
    partners: [{ tag: "紫色", flowers: [{ id: 2 }] }],
  });
});
