import { expect, test } from "vite-plus/test";
import {
  readEcologyCreature,
  readPlacementRules,
  readRequirements,
  targetReader,
} from "./conditions.ts";

test("生态配置完整对应一个生物，保留零参数", () => {
  expect(readEcologyCreature(1002, "44103,2,0,16")).toBe(44103);
  expect(readEcologyCreature(1002, null)).toBeNull();
  for (const raw of [
    "44103,2,,16",
    "44103,2,0",
    "44103,2,0,16;44104,1,0,1",
    "0,2,0,16",
    "44103,2,0,9007199254740992",
  ])
    expect(() => readEcologyCreature(1002, raw)).toThrow("288.12 (1002)");
});

const tagIds = new Map([
  ["座椅", 30008],
  ["置物桌", 30016],
  ["花株", 668592871],
  ["白色", 20024],
]);
const target = targetReader((name) => tagIds.get(name));

test("保留承载、标签交集、面积和组合摆法", () => {
  expect(
    readRequirements(
      1,
      "2,置物桌,白色&花株,4,2*2;",
      "2,置物桌,白色&花株,4,2*2:120090,1,120091,2;",
      target,
    ),
  ).toEqual([
    {
      support: { allTagIds: [30016] },
      target: { allTagIds: [20024, 668592871] },
      quantity: 4,
      area: { width: 2, height: 2 },
      examples: [
        { itemId: 120090, quantity: 1 },
        { itemId: 120091, quantity: 2 },
      ],
    },
  ]);
});

test("只允许已登记的露营地座椅差异", () => {
  const chairs = (id: number, configured: number, displayed: number) =>
    readRequirements(id, `1,座椅,${configured}`, `1,座椅,${displayed}:1862,2`, target);
  expect(chairs(1007, 3, 2)[0].quantity).toBe(2);
  expect(chairs(1008, 3, 3)[0].quantity).toBe(3);
  expect(() => chairs(1007, 2, 2)).toThrow("移除修正");
  expect(() => chairs(1007, 3, 3)).toThrow("重新实测");
  expect(() => chairs(1007, 3, 1)).toThrow("重新实测");
  expect(() => chairs(1008, 3, 2)).toThrow("数量差异");
  expect(() => readRequirements(1007, "1,置物桌,3", "1,置物桌,3", target)).toThrow("缺失");
  expect(() => readRequirements(1007, "1,座椅,3", "1,座椅,2:1862,3", target)).toThrow("示例");
  expect(() => readRequirements(1007, "1,座椅,3", "1,置物桌,2", target)).toThrow("shape");
  expect(() => readRequirements(1007, "1,座椅,3", "1,座椅,2:1862", target)).toThrow("examples");
  expect(() => target("未知标签")).toThrow("Unknown vignette tag");
});

test("只读取物品规则的文案，并保留重复相邻对象", () => {
  const readText = (id: number) => {
    expect([3, 5]).toContain(id);
    return null;
  };
  expect(readPlacementRules([1, 10], null, target, readText)).toEqual([]);
  expect(readPlacementRules([1, 3], "1,花株,花株", target, readText)).toEqual([
    {
      kind: "adjacent",
      ruleId: 3,
      targets: [{ allTagIds: [668592871] }, { allTagIds: [668592871] }],
      text: null,
    },
  ]);
  expect(readPlacementRules([1, 9, 5], "2,花株,水域", target, readText)).toEqual([
    { kind: "near-water", ruleId: 5, target: { allTagIds: [668592871] }, text: null },
  ]);
  expect(() => readPlacementRules([1, 9, 5], "2,花株,草地", target, () => null)).toThrow(
    "near-water",
  );
  expect(() => readPlacementRules([1, 9, 5], null, target, () => null)).toThrow("coverage");
  expect(() => readPlacementRules([1, 11], null, target, () => null)).toThrow(
    "Unknown vignette placement rule",
  );
});
