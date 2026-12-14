import { expect, test } from "vite-plus/test";
import {
  collection,
  datasetFixture,
  plant,
  reference,
} from "../../../../../packages/schema/tests/fixture.ts";
import { assembleFlowerBreeding, parseFlowerBreeding } from "./flower-breeding.ts";

const { catalog } = datasetFixture();
catalog.items.push(
  ...[1, 2, 3, 4].map((id) => ({ ...plant(id), plantType: "flower" as const })),
  plant(5),
  reference(6),
);
catalog.collections.push(collection(10, "plant", [1, 2, 3, 4, 5, 6]));
const recipe = { seriesId: 10, parentItemIds: [2, 1], productItemId: 3 };
const parse = (recipes: unknown[]) => parseFlowerBreeding(Buffer.from(JSON.stringify({ recipes })));

test("配方独立于客户端修订，内容变化更新摘要", () => {
  expect(parse([recipe]).sha256).not.toBe(parse([]).sha256);
  expect(() => parseFlowerBreeding(Buffer.from('{"recipes":[],"sources":{}}'))).toThrow("sources");
  expect(() => parse([{ ...recipe, parentItemIds: [1] }])).toThrow("parentItemIds");
  expect(() => parse([{ ...recipe, productItemId: 0 }])).toThrow("productItemId");
  expect(() => parse([recipe, { ...recipe, parentItemIds: [1, 2] }])).toThrow("重复杂交配方");
});

test("组装保留同色亲本和多个可能产物，按 ID 排序并保留原记录位置", () => {
  const result = assembleFlowerBreeding(
    catalog,
    parse([{ ...recipe, productItemId: 4 }, recipe, { ...recipe, parentItemIds: [1, 1] }]),
  );
  expect(result.catalog.collections[0]?.flowerBreeding).toEqual([
    { parentItemIds: [1, 1], productItemId: 3 },
    { parentItemIds: [1, 2], productItemId: 3 },
    { parentItemIds: [1, 2], productItemId: 4 },
  ]);
  expect(
    result.fields[0]?.sources.map((proof) => proof.kind === "manual" && proof.pointer),
  ).toEqual(["/recipes/2", "/recipes/1", "/recipes/0"]);
  expect(
    assembleFlowerBreeding(catalog, parse([])).catalog.collections[0]?.flowerBreeding,
  ).toBeNull();
});

test("组装拒绝非花朵、仅供引用物品和跨系列配方", () => {
  for (const productItemId of [5, 6, 99])
    expect(() => assembleFlowerBreeding(catalog, parse([{ ...recipe, productItemId }]))).toThrow(
      "正式花朵",
    );
  const catalogWithoutMember = { ...catalog, collections: [collection(10, "plant", [1, 2])] };
  expect(() => assembleFlowerBreeding(catalogWithoutMember, parse([recipe]))).toThrow("正式花朵");
  expect(() => assembleFlowerBreeding(catalog, parse([{ ...recipe, seriesId: 11 }]))).toThrow(
    "未知植物系列",
  );
});
