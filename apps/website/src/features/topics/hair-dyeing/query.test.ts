import { expect, test } from "vite-plus/test";
import { emptyHairDyeing, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { flowerDyeingUses } from "@/features/clothing/flower-dyeing";
import { buildDyeingTopic } from "./model";
import {
  flowersInCell,
  pairIngredients,
  queryDyeing,
  recipeIngredients,
  recipeTags,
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
  colorGroups: [group(1, "紫色系"), group(2, "黑色系"), group(3, "绿色系")],
  colorBlocks: [{ id: 1, displayColor: [1, 2, 3, 255], visualKind: "tint", icon: null }],
};
const topic = buildDyeingTopic(
  rules,
  {
    items: rules.flowerInputs.map(({ itemId, colorTags }, index) => ({
      id: itemId,
      name: ["黑绒百合", "紫霞百合", "黄百合", "绿向日葵"][index],
      kind: "plant",
      category: "花",
      flowerColors: colorTags,
      image: null,
      quality: null,
      tagIds: [],
      description: null,
      drops: null,
    })),
    inspoBoxes: [],
    purchaseOffers: [],
    shops: [],
    collections: [
      {
        id: 10,
        name: "百合",
        memberKind: "plant",
        memberIds: [1, 2],
        image: null,
        description: null,
        quality: null,
        flowerHybridization: null,
      },
    ],
  },
  { images: [] },
);
const lily = topic.flowers[0];
const selection = { kind: "flower", flower: lily } as const;
const at = (first: string, second: string) =>
  topic.matrix[topic.colors.indexOf(first)][topic.colors.indexOf(second)];

test("完整矩阵区分缺花材、无规则，按无序且不同的花材计数", () => {
  expect(at("紫色", "黄色")).toBe(at("黄色", "紫色"));
  expect(at("紫色", "黄色").count).toBe(2);
  expect(at("红色", "黑色")).toMatchObject({ count: 0, group: { id: 1, swatches: ["#010203"] } });
  expect(at("黄色", "黄色")).toMatchObject({ count: 0, group: { id: 3 } });
  expect(at("紫色", "紫色").group).toBeNull();
});

test("对角线按匹配色列出单花，可选择双色花，也保留独立的同色双花规则", () => {
  const purple = topic.singleByColor.get("紫色")!;
  expect(purple).toMatchObject({ count: 2, group: { id: 1 } });
  expect(recipeTags(purple)).toEqual(["紫色"]);
  expect(recipeIngredients(topic, purple, [topic.flowers[1]])).toEqual([topic.flowers[1]]);
  expect(recipeIngredients(topic, purple, [lily])).toEqual([lily]);
  const yellow = at("黄色", "黄色");
  expect(topic.singleByColor.get("黄色")).toMatchObject({ count: 1, group: { id: 1 } });
  expect(yellow).toMatchObject({ count: 0, group: { id: 3 } });
  expect(recipeTags(yellow)).toEqual(["黄色", "黄色"]);
});

test("单花缺花材时仍可按规则的目标色查询可用双花", () => {
  const black = topic.singleByColor.get("黑色")!;
  expect(black).toMatchObject({ count: 0, group: { id: 2 } });
  expect(recipeIngredients(topic, black, [lily])).toEqual([null]);
  const result = queryDyeing(topic, black.group!.id, null);
  expect(result.singles).toEqual([]);
  expect(result.pairs.map(recipeTags)).toEqual([
    ["黄色", "紫色"],
    ["紫色", "绿色"],
  ]);
  expect(topic.singleByColor.get("红色")?.group).toBeNull();
});

test("双色花只计入染发匹配色，可从多花格反查配方", () => {
  const family = topic.families[0];
  for (const petal of lily.petals) expect(flowersInCell(family.flowers, petal)).toEqual([]);
  const flowers = flowersInCell(family.flowers, "紫色");
  expect(flowers).toEqual([lily, topic.flowers[1]]);
  const result = queryDyeing(topic, 2, { kind: "cell", family: family.name, tag: "紫色", flowers });
  expect(result.singles).toEqual([]);
  expect(result.pairs).toHaveLength(2);
  expect(pairIngredients(topic, at("紫色", "黄色"), [lily]).map((flower) => flower?.id)).toEqual([
    3, 1,
  ]);
  expect(queryDyeing(topic, 3, selection)).toMatchObject({ pairs: [], singles: [] });
});

test("单花成功与双花无解独立计算，结果与花朵详情一致", () => {
  expect(queryDyeing(topic, 1, selection)).toMatchObject({ singles: [lily], pairs: [] });
  const items = new Map(topic.flowers.map((flower) => [flower.id, { ...flower, browsable: true }]));
  const uses = flowerDyeingUses(rules, lily.id, items);
  expect(uses.find((entry) => entry.single)?.id).toBe(lily.singleGroup);
  const black = queryDyeing(topic, 2, selection);
  const partners = black.pairs.flatMap((pair) =>
    pairIngredients(topic, pair, [lily]).flatMap((flower) =>
      flower && flower.id !== lily.id ? [flower.id] : [],
    ),
  );
  expect(partners.sort((left, right) => left - right)).toEqual(
    uses
      .find((entry) => entry.id === 2)
      ?.partners.map((flower) => flower.id)
      .sort((left, right) => left - right),
  );
});
