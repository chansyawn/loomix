import { expect, it } from "vite-plus/test";
import {
  compareListCount,
  listSort,
  listSortOptions,
  listSortSelection,
  recordTableSorting,
  tableSorting,
} from "./sort";

it("round trips supported sorts and clears unsupported table sorting", () => {
  for (const sort of [
    "original",
    "name-asc",
    "name-desc",
    "quality-asc",
    "quality-desc",
    "members-asc",
    "members-desc",
    "harvest-count-asc",
    "harvest-count-desc",
    "recipes-asc",
    "recipes-desc",
  ] as const)
    expect(listSort(tableSorting(sort))).toBe(sort);
  expect(listSort([{ id: "category", desc: false }])).toBe("original");
  recordTableSorting("name-asc", (sort) => expect(sort).toBe("name-desc")).onChange((previous) =>
    previous.map((sort) => ({ ...sort, desc: true })),
  );
});

it("sorts known counts numerically with unknown counts last in both directions", () => {
  const counts = [null, 10, 0, 2];
  expect([...counts].sort((left, right) => compareListCount(left, right, 1))).toEqual([
    0,
    2,
    10,
    null,
  ]);
  expect([...counts].sort((left, right) => compareListCount(left, right, -1))).toEqual([
    10,
    2,
    0,
    null,
  ]);
});

it("offers sorts only for visible sortable fields and falls back to the default", () => {
  const options = {
    original: "默认",
    "recipes-asc": "少到多",
    "recipes-desc": "多到少",
    "quality-desc": "高到低",
  };
  expect(listSortOptions(options, [{ id: "quality", sortable: false }])).toEqual({
    original: "默认",
  });
  expect(listSortSelection("recipes-desc", options, [])).toEqual({
    value: "original",
    options: { original: "默认" },
  });
  expect(listSortOptions(options, [{ id: "recipes", sortable: true }])).toEqual({
    original: "默认",
    "recipes-asc": "少到多",
    "recipes-desc": "多到少",
  });
});
