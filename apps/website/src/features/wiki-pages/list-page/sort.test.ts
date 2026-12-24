import { expect, it } from "vite-plus/test";
import {
  listControls,
  defineSort,
  sortRecords,
  listSort,
  recordTableSorting,
  tableSorting,
} from "./sort";

it("排序字段与表头双向同步，忽略不支持的字段", () => {
  for (const sort of [
    "original",
    "name-asc",
    "name-desc",
    "rarity-asc",
    "rarity-desc",
    "members-desc",
    "minSize-asc",
    "maxSize-desc",
    "recipes-asc",
    "recipes-desc",
    "kind-asc",
  ] as const)
    expect(listSort(tableSorting(sort))).toBe(sort);
  expect(listSort([{ id: "id", desc: false }])).toBe("original");
  recordTableSorting("name-asc", defineSort("name").options(), (sort) =>
    expect(sort).toBe("name-desc"),
  ).onChange((previous) => previous.map((sort) => ({ ...sort, desc: true })));
});
it("尺寸的两个排序入口各自保留完整名称，未启用的字段不提供排序", () => {
  const sorting = recordTableSorting(
    "maxSize-desc",
    defineSort("minSize", "maxSize").options(),
    () => {},
  );
  expect(sorting.sortLabel("minSize")).toBe("尺寸 (最小值)");
  expect(sorting.sortLabel("maxSize")).toBe("尺寸 (最大值)");
  expect(sorting.sortLabel("original")).toBeUndefined();
  expect(sorting.sortLabel("rarity")).toBeUndefined();
  expect(sorting.sortLabel("toString")).toBeUndefined();
});
it("相同数值保持来源顺序，空值在两个方向都排末尾", () => {
  const rows = [null, 2, 10, 2].map((rarity, index) => ({ name: String(index), rarity }));
  expect(sortRecords([...rows], "rarity-asc").map((row) => row.name)).toEqual(["1", "3", "2", "0"]);
  expect(sortRecords([...rows], "rarity-desc").map((row) => row.name)).toEqual([
    "2",
    "1",
    "3",
    "0",
  ]);
  expect(defineSort("name").schema.parse("recipes-asc")).toBe("original");
});
it("清除筛选保留搜索，清除所有条件仍保留布局和排序", () => {
  const empty = () => ({ q: "", sort: "original" as const, layout: "grid", tags: [] as string[] });
  const query = { q: "花", sort: "name-asc" as const, layout: "table", tags: ["1"] };
  const changes: unknown[] = [];
  const controls = listControls<typeof query | ReturnType<typeof empty>>(
    query,
    empty,
    defineSort("name").options(),
    (next) => changes.push(next),
  );
  controls.clearFilters();
  controls.clear();
  expect(changes).toEqual([
    { q: "花", sort: "name-asc", layout: "table", tags: [] },
    { q: "", sort: "name-asc", layout: "table", tags: [] },
  ]);
});
it("按当前语言的自然数字顺序排列名称，同名不按编号重排", () => {
  const rows = [
    { id: 1, name: "A10" },
    { id: 3, name: "A2" },
    { id: 2, name: "A2" },
  ];
  expect(sortRecords([...rows], "name-asc").map((row) => row.id)).toEqual([3, 2, 1]);
  expect(sortRecords([...rows], "name-desc").map((row) => row.id)).toEqual([1, 3, 2]);
});
