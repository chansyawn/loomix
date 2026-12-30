import { expect, test } from "vite-plus/test";
import type { HairDyeing } from "@loomix/schema/hair-dyeing";
import { createFlowerDyeingIndex } from "../src/hair-dyeing.ts";

test("鲜花双标签先折叠，配花无序并按色组排序及规则 ID 取首个", () => {
  const group = (
    id: number,
    sort: number,
    flowerMatchEnabled = true,
  ): HairDyeing["colorGroups"][number] => ({
    id,
    name: null,
    colorBlockIds: [],
    displayColor: [0, 0, 0, 0],
    icon: null,
    unlock: { mode: "full", sort, flowerMatchEnabled, unlockCost: null, dyeCost: null },
  });
  const orange = {
    id: 1,
    groupId: 262,
    outputTag: "橙色",
    singleTag: "橙色",
    pairTags: ["白色", "黄色"],
  } satisfies HairDyeing["flowerRules"][number];
  const { match, ruleForColors, colorForFlower } = createFlowerDyeingIndex({
    flowerCosts: [],
    flowerInputs: [
      { itemId: 50199, colorTags: ["白色"] },
      { itemId: 50203, colorTags: ["黄色"] },
      { itemId: 56237, colorTags: ["白色", "黄色"] },
      { itemId: 56001, colorTags: ["黄色"] },
      { itemId: 56002, colorTags: ["黄色", "紫色"] },
    ],
    colorGroups: [group(262, 3), group(263, 4), group(264, 1, false)],
    flowerRules: [
      { ...orange, id: 6 },
      { ...orange, id: 5, groupId: 263 },
      { ...orange, id: 2, groupId: 264 },
      orange,
    ],
  });
  expect(match(50199, 50203)).toEqual(orange);
  expect(match(50203, 50199)).toEqual(orange);
  expect(match(56237)).toEqual(orange);
  expect(match(50203, 50203)).toBeNull();
  expect(match(50203, 56001)).toBeNull();
  expect(match(56002)).toBeNull();
  expect(match(1)).toBeNull();
  expect(colorForFlower(56237)).toBe("橙色");
  expect(colorForFlower(56002)).toBeNull();
  expect(ruleForColors("橙色")).toEqual(match(56237));
  expect(ruleForColors("黄色", "白色")).toEqual(match(50203, 50199));
});

test("按品质查用量，稀有度未记录或缺档时不猜测", () => {
  const { quantityForRarity } = createFlowerDyeingIndex({
    flowerInputs: [],
    flowerRules: [],
    colorGroups: [],
    flowerCosts: [
      { rarity: 0, quantity: 18 },
      { rarity: 2, quantity: 3 },
    ],
  });
  expect([0, 1, 2, null].map(quantityForRarity)).toEqual([18, undefined, 3, undefined]);
});
