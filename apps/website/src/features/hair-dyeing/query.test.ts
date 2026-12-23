import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { expect, test } from "vite-plus/test";
import { createImageResolver } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import { emptyHairDyeing, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { buildHairDyeingData, recipeCombinationCount, type DyeRecipe } from "./model";
import {
  allColors,
  allowedFlowerTags,
  canPickRecipe,
  flowerDyeingUses,
  flowerPreview,
  pickMatrixItem,
  recipePreview,
  flowerDyeingResults,
  usesColor,
  type MatrixPick,
  type MatrixSelection,
} from "./query";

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
    drops: null,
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
const lilyCell = { kind: "cell", familyId: 10, tag: "紫色" } as const;
const at = (first: string, second: string) => {
  const left = dyeing.colors.indexOf(first);
  const right = dyeing.colors.indexOf(second);
  return dyeing.matrix[Math.max(left, right)][Math.min(left, right)];
};
const target = (targetId: number): MatrixSelection => ({ ...allColors, targetId });
const choose = (recipe: DyeRecipe) => ({ kind: "recipe", recipe }) as const;
const pick = (state: MatrixSelection, action: MatrixPick) => pickMatrixItem(dyeing, state, action);

test("花材组合数按筛选后的候选计算，同色双花排除自身和对调的重复组合", () => {
  const purple = dyeing.singleByColor.get("紫色")!;
  const pair = at("紫色", "绿色");
  expect(recipeCombinationCount(dyeing, purple, null)).toBe(2);
  expect(recipeCombinationCount(dyeing, purple, 0)).toBe(1);
  expect(recipeCombinationCount(dyeing, pair, null)).toBe(2);
  expect(recipeCombinationCount(dyeing, pair, 0)).toBe(0);
  expect(recipeCombinationCount(dyeing, pair, 2)).toBe(1);
  const same = { ...pair, first: "紫色", second: "紫色", count: 6 };
  const four = { ...dyeing, countsByRarity: new Map([[2, new Map([["紫色", 4]])]]) };
  expect(recipeCombinationCount(four, same, 2)).toBe(6);
  expect(recipeCombinationCount(dyeing, same, 2)).toBe(0);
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

test("三角矩阵各列只保留一个配方格，区分缺花材与无规则", () => {
  expect(dyeing.matrix.map((row) => row.length)).toEqual([1, 2, 3]);
  expect(at("紫色", "黄色").count).toBe(2);
  expect(at("黄色", "黄色")).toMatchObject({ count: 0, group: { id: 3 } });
  expect(at("紫色", "紫色").group).toBeNull();
});

test("对角线按匹配色计算单花数量，也保留独立的同色双花规则", () => {
  const purple = dyeing.singleByColor.get("紫色")!;
  expect(purple).toMatchObject({ count: 2, group: { id: 1 } });
  expect(usesColor(purple, "紫色")).toBe(true);
  expect(usesColor(purple, "黑色")).toBe(false);
  const yellow = at("黄色", "黄色");
  expect(dyeing.singleByColor.get("黄色")).toMatchObject({ count: 1, group: { id: 1 } });
  expect(yellow).toMatchObject({ count: 0, group: { id: 3 } });
});

test("无匹配花材的颜色隐藏在色轴上，仍可作为配方结果", () => {
  expect(dyeing.colors).toEqual(["黄色", "紫色", "绿色"]);
  expect(at("黄色", "紫色").group?.name).toBe("黑色系");
  expect(at("紫色", "绿色").group?.name).toBe("黑色系");
  expect(
    buildHairDyeingData({ ...rules, flowerInputs: [] }, catalog, resolveImage, tags).colors,
  ).toEqual([]);
});

test("无法折算匹配色的双色花不会产生空系列或详情结果", () => {
  const unmatched = buildHairDyeingData(
    { ...rules, flowerInputs: [{ itemId: 1, colorTags: ["蓝色", "绿色"] }] },
    catalog,
    resolveImage,
    tags,
  );
  expect(unmatched.families).toEqual([]);
  expect(unmatched.colors).toEqual([]);
  expect(flowerDyeingUses(unmatched, 1)).toBeNull();
});

test("目标发色从可用配方去重，包含仅能通过双花染出的色系", () => {
  const withoutGreen = buildHairDyeingData(
    { ...rules, flowerInputs: rules.flowerInputs.filter((flower) => flower.itemId !== 4) },
    catalog,
    resolveImage,
    tags,
  );
  expect(withoutGreen.targets.map((target) => target.id)).toEqual([1, 2]);
  const black = target(2);
  const hits = dyeing.matrix.flat().filter((recipe) => canPickRecipe(recipe, black));
  expect(new Set(hits)).toEqual(new Set([at("黄色", "紫色"), at("紫色", "绿色")]));
  expect(hits).toHaveLength(2);
  expect(canPickRecipe(dyeing.singleByColor.get("紫色")!, black)).toBe(false);
  expect(canPickRecipe(at("黄色", "黄色"), target(3))).toBe(false);
});

test("资源加入首种黑色匹配花材后，色轴自动显示黑色", () => {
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
  expect(updated.singleByColor.get("黑色")).toMatchObject({ count: 1, group: { id: 2 } });
  expect(canPickRecipe(updated.singleByColor.get("黑色")!, target(2))).toBe(true);
  const black = updated.colors.indexOf("黑色");
  expect(updated.matrix[black][0]).toMatchObject({ first: "黄色", second: "黑色" });
  expect(updated.families[0].flowersByColor.get("黑色")).toMatchObject([
    { id: 5, name: "黑花", image: null, browsable: true },
  ]);
});

test("目标发色分开统计可用配法与色调，保留客户端色卡顺序", () => {
  expect(recipePreview(dyeing, target(1))).toEqual({
    label: "紫色系",
    summary: "2 种配法 · 2 个色调",
  });
  expect(dyeing.targets.find((group) => group.id === 1)?.swatches).toEqual([
    { id: 2, color: "#7B659F" },
    { id: 1, color: "#010203" },
  ]);
  expect(recipePreview(dyeing, target(2))).toMatchObject({
    label: "黑色系",
    summary: "2 种配法 · 1 个色调",
  });
  expect(recipePreview(dyeing, target(3))).toMatchObject({
    label: "绿色系",
    summary: "1 种配法 · 1 个色调",
  });
});

test("配方预览显示单花或双花公式，缺花材的配方保留标识", () => {
  const yellow = dyeing.singleByColor.get("黄色")!;
  expect(recipePreview(dyeing, pick(allColors, choose(yellow)))).toEqual({
    label: "单花 · 黄 → 紫色系",
    summary: null,
  });
  expect(recipePreview(dyeing, pick(allColors, choose(at("黄色", "紫色"))))?.label).toBe(
    "黄＋紫 → 黑色系",
  );
  expect(recipePreview(dyeing, pick(allColors, choose(at("黄色", "黄色"))))?.label).toBe(
    "黄＋黄 → 绿色系（缺花材）",
  );
  expect(recipePreview(dyeing, allColors)).toBeNull();
});

test("系列按匹配色去重计数，点花材格只关联可用的配方", () => {
  expect(flowerPreview(dyeing, lilyCell)).toMatchObject({
    label: "百合 · 紫色匹配",
    summary: "2 种",
    flowers: [
      { id: 1, name: "黑绒百合", rarity: 2, image: iconFile, browsable: true },
      { id: 2, name: "紫霞百合", rarity: 0, image: null, browsable: true },
    ],
  });
  expect(flowerPreview(dyeing, { kind: "cell", familyId: null, tag: "绿色" })).toMatchObject({
    label: "未分系列 · 绿色匹配",
    summary: "1 种",
    flowers: [{ id: 4, name: "绿花", rarity: 2, image: null, browsable: true }],
  });
  expect(dyeing.rarities).toEqual([0, 2]);
  expect(dyeing.counts.get("紫色")).toBe(2);
  const state = pick(allColors, lilyCell);
  expect(canPickRecipe(dyeing.singleByColor.get("紫色")!, state)).toBe(true);
  expect(canPickRecipe(at("紫色", "黄色"), state)).toBe(true);
  expect(canPickRecipe(at("紫色", "紫色"), state)).toBe(false);
});

test("目标筛选下可同时查看公式与花名，取消配方回到该发色，全部重置查询", () => {
  const black = pick(allColors, { kind: "target", groupId: 2 });
  const pair = choose(at("黄色", "紫色"));
  const chosen = pick(black, pair);
  expect(allowedFlowerTags(dyeing, chosen)).toEqual(new Set(["黄色", "紫色"]));
  expect(pick(chosen, { kind: "cell", familyId: null, tag: "绿色" })).toBe(chosen);
  const withFlower = pick(chosen, lilyCell);
  expect(withFlower.targetId).toBe(2);
  expect(recipePreview(dyeing, withFlower)?.label).toBe("黄＋紫 → 黑色系");
  expect(flowerPreview(dyeing, withFlower.flower)?.flowers).toHaveLength(2);
  expect(pick(withFlower, lilyCell)).toEqual(chosen);
  expect(pick(withFlower, pair)).toEqual(black);
  expect(pick(withFlower, { kind: "target", groupId: 1 })).toEqual(target(1));
  expect(pick(withFlower, { kind: "target", groupId: null })).toEqual(allColors);
});

test("从花材反查时可以点选配方，再次点选恢复花材筛选", () => {
  const fromFlower = pick(allColors, lilyCell);
  expect(recipePreview(dyeing, fromFlower)).toMatchObject({
    label: "紫色匹配",
    summary: "3 种配法",
  });
  expect(pick(fromFlower, choose(at("黄色", "黄色")))).toBe(fromFlower);
  const pair = at("黄色", "紫色");
  const chosen = pick(fromFlower, choose(pair));
  expect(chosen.flower).toEqual(lilyCell);
  expect(chosen.choice).toBe(pair);
  expect(pick(chosen, choose(pair))).toEqual(fromFlower);
});

test("百合格关联的结果色系与双色花详情一致", () => {
  const uses = flowerDyeingUses(dyeing, 1)!;
  expect(uses.tag).toBe("紫色");
  expect(dyeing.singleByColor.get("紫色")?.group?.id).toBe(
    uses.results.find((entry) => entry.single)?.group.id,
  );
  const groups = dyeing.matrix
    .flat()
    .filter((pair) => canPickRecipe(pair, { ...allColors, flower: lilyCell }))
    .map((pair) => pair.group?.id);
  expect(new Set(groups)).toEqual(
    new Set(uses.results.filter((entry) => entry.partners.length).map((entry) => entry.group.id)),
  );
  expect(uses.results).toMatchObject([
    { single: true, group: { swatches: [{ id: 2 }, { id: 1 }] } },
    {
      single: false,
      partners: [
        { tag: "黄色", flowers: [{ id: 3 }] },
        { tag: "绿色", flowers: [{ id: 4 }] },
      ],
    },
  ]);
  expect(flowerDyeingUses(dyeing, 99)).toBeNull();
});

test("稀有度与目标发色取交集，花名、数量和可用配方按同一稀有度筛选", () => {
  const black = pick(allColors, { kind: "target", groupId: 2 });
  const rare = pick(black, { kind: "rarity", rarity: 2 });
  expect(
    flowerPreview(dyeing, lilyCell, rare.rarity)?.flowers.map((flower) => flower.name),
  ).toEqual(["黑绒百合"]);
  expect(dyeing.countsByRarity.get(2)).toEqual(
    new Map([
      ["紫色", 1],
      ["绿色", 1],
    ]),
  );
  expect(allowedFlowerTags(dyeing, rare)).toEqual(new Set(["绿色", "紫色"]));
  expect(recipePreview(dyeing, rare)).toMatchObject({
    label: "黑色系",
    summary: "1 种配法 · 1 个色调",
  });
  expect(canPickRecipe(at("黄色", "紫色"), rare)).toBe(false);
  expect(canPickRecipe(at("紫色", "绿色"), rare)).toBe(true);

  const common = pick(pick(rare, lilyCell), { kind: "rarity", rarity: 0 });
  expect(common.flower).toBeNull();
  expect(allowedFlowerTags(dyeing, common)).toEqual(new Set());
  expect(recipePreview(dyeing, common)).toMatchObject({
    label: "黑色系",
    summary: "0 种配法 · 1 个色调",
  });
  expect(pick(common, lilyCell)).toBe(common);
  const allTargets = pick(common, { kind: "target", groupId: null });
  expect(allTargets.rarity).toBe(0);
  expect(pick(allTargets, { kind: "cell", familyId: null, tag: "黄色" })).toBe(allTargets);
  expect(
    flowerPreview(dyeing, lilyCell, allTargets.rarity)?.flowers.map((flower) => flower.name),
  ).toEqual(["紫霞百合"]);
  expect(pick(rare, { kind: "rarity", rarity: null })).toEqual(black);
});

test("同色双花必须有两种不同的同稀有度花材", () => {
  const sameColorRule = {
    ...rules,
    flowerRules: [...rules.flowerRules, rule(6, 1, "紫色", ["紫色", "紫色"])],
  };
  const separate = buildHairDyeingData(sameColorRule, catalog, resolveImage, tags);
  const purple = separate.colors.indexOf("紫色");
  const pair = separate.matrix[purple][purple];
  expect(pair.count).toBe(1);
  expect(pair.rarities).toEqual([]);
  const together = buildHairDyeingData(
    sameColorRule,
    {
      ...catalog,
      items: catalog.items.map((item) => (item.id === 2 ? { ...item, rarity: 2 } : item)),
    },
    resolveImage,
    tags,
  );
  expect(together.matrix[purple][purple].rarities).toEqual([2]);
  const lily = together.flowersByColor.get("紫色")![0];
  expect(
    flowerDyeingResults(separate, separate.flowersById.get(lily.id)!, 2).find(
      ({ group }) => group.id === 1,
    )?.partners,
  ).toEqual([]);
  expect(flowerDyeingResults(together, lily, 2).find(({ group }) => group.id === 1)).toMatchObject({
    single: true,
    partners: [{ tag: "紫色", flowers: [{ id: 2 }] }],
  });
});

test("从具体花材反查时按结果色系合并配方，稀有度同时约束选花和搭配", () => {
  const lily = dyeing.flowersByColor.get("紫色")![0];
  const black = flowerDyeingResults(dyeing, lily, null).find(({ group }) => group.id === 2);
  expect(black).toMatchObject({
    single: false,
    partners: [
      { tag: "黄色", flowers: [{ id: 3 }] },
      { tag: "绿色", flowers: [{ id: 4 }] },
    ],
  });
  expect(flowerDyeingResults(dyeing, lily, 0)).toEqual([]);
  const rare = flowerDyeingResults(dyeing, lily, 2).find(({ group }) => group.id === 2);
  expect(rare?.partners).toMatchObject([{ tag: "绿色", flowers: [{ id: 4, name: "绿花" }] }]);
});
