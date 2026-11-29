import { expect, test } from "vite-plus/test";
import { emptyHairDyeing, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { flowerDyeingUses } from "@/features/clothing/flower-dyeing";
import { buildDyeingTopic } from "./model";
import { isRelatedRecipe, sameSelection, usesColor } from "./query";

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
const topic = buildDyeingTopic(rules, {
  collections: [
    {
      id: 10,
      name: "百合",
      memberKind: "plant",
      memberIds: [1, 2, 2],
      image: null,
      description: null,
      quality: null,
      flowerHybridization: null,
    },
  ],
});
const lilyCell = { kind: "cell", familyId: 10, tag: "紫色" } as const;
const at = (first: string, second: string) =>
  topic.matrix[topic.colors.indexOf(first)][topic.colors.indexOf(second)];

test("完整矩阵区分缺花材、无规则，按无序且不同的花材计数", () => {
  expect(at("紫色", "黄色")).toBe(at("黄色", "紫色"));
  expect(at("紫色", "黄色").count).toBe(2);
  expect(at("黄色", "黄色")).toMatchObject({ count: 0, group: { id: 3 } });
  expect(at("紫色", "紫色").group).toBeNull();
});

test("对角线按匹配色计算单花数量，也保留独立的同色双花规则", () => {
  const purple = topic.singleByColor.get("紫色")!;
  expect(purple).toMatchObject({ count: 2, group: { id: 1 } });
  expect(usesColor(purple, "紫色")).toBe(true);
  expect(usesColor(purple, "黑色")).toBe(false);
  const yellow = at("黄色", "黄色");
  expect(topic.singleByColor.get("黄色")).toMatchObject({ count: 1, group: { id: 1 } });
  expect(yellow).toMatchObject({ count: 0, group: { id: 3 } });
  expect(sameSelection(topic.singleByColor.get("黄色")!, yellow)).toBe(false);
});

test("无匹配花材的颜色隐藏在色轴上，仍可作为配方结果", () => {
  expect(topic.colors).toEqual(["黄色", "紫色", "绿色"]);
  expect(at("黄色", "紫色").group?.name).toBe("黑色系");
  expect(at("紫色", "绿色").group?.name).toBe("黑色系");
  expect(buildDyeingTopic({ ...rules, flowerInputs: [] }, { collections: [] }).colors).toEqual([]);
});

test("资源加入首种黑色匹配花材后，色轴自动显示黑色", () => {
  const updated = buildDyeingTopic(
    { ...rules, flowerInputs: [...rules.flowerInputs, { itemId: 5, colorTags: ["黑色"] }] },
    { collections: [] },
  );
  expect(updated.colors).toEqual(["黄色", "紫色", "绿色", "黑色"]);
  expect(updated.singleByColor.get("黑色")).toMatchObject({ count: 1, group: { id: 2 } });
  const black = updated.colors.indexOf("黑色");
  expect(updated.matrix[black][0]).toMatchObject({ first: "黄色", second: "黑色" });
  expect(updated.matrix[0][black]).toBe(updated.matrix[black][0]);
  expect(updated.families[0].counts.get("黑色")).toBe(1);
});

test("系列按匹配色去重计数，点花材格只关联可用的配方", () => {
  expect(topic.families[0].counts).toEqual(new Map([["紫色", 2]]));
  expect(topic.families[1]).toMatchObject({
    id: null,
    counts: new Map([
      ["黄色", 1],
      ["绿色", 1],
    ]),
  });
  expect(topic.counts.get("紫色")).toBe(2);
  expect(isRelatedRecipe(topic.singleByColor.get("紫色")!, lilyCell)).toBe(true);
  expect(isRelatedRecipe(at("紫色", "黄色"), lilyCell)).toBe(true);
  expect(isRelatedRecipe(at("紫色", "紫色"), lilyCell)).toBe(false);
  expect(sameSelection(lilyCell, { ...lilyCell })).toBe(true);
  expect(sameSelection(lilyCell, { ...lilyCell, familyId: null })).toBe(false);
  expect(sameSelection(at("黄色", "紫色"), at("紫色", "黄色"))).toBe(true);
});

test("百合格关联的结果色系与双色花详情一致", () => {
  const items = new Map(
    rules.flowerInputs.map(({ itemId }) => [
      itemId,
      { id: itemId, name: String(itemId), browsable: true, image: null },
    ]),
  );
  const uses = flowerDyeingUses(rules, 1, items);
  expect(topic.singleByColor.get("紫色")?.group?.id).toBe(uses.find((entry) => entry.single)?.id);
  const groups = topic.matrix
    .flat()
    .filter((pair) => isRelatedRecipe(pair, lilyCell))
    .map((pair) => pair.group?.id);
  expect(new Set(groups)).toEqual(
    new Set(uses.filter((entry) => entry.partners.length).map((entry) => entry.id)),
  );
});
