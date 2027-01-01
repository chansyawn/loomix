import { describe, expect, it } from "vite-plus/test";
import type { FurnitureItem, FurnitureSet } from "./model.ts";
import { indexMembership } from "@/features/omnidex/data/membership";
import { filterGroups, queryFurniture } from "./query";
import { emptyQuery, missing, ungrouped } from "./search";

function item(
  id: number,
  name: string,
  fields: Partial<Omit<FurnitureItem, "id" | "name">> = {},
): FurnitureItem {
  return {
    id,
    name,
    image: null,
    description: null,
    rarity: null,
    classificationTags: [],
    furnitureType: null,
    areaLoad: null,
    size: null,
    colors: null,
    materialTags: null,
    inspoCards: [],
    ...fields,
  };
}

const items: FurnitureItem[] = [
  item(1, "手工图桌", {
    rarity: 0,
    classificationTags: [{ value: "208", label: "其他" }],
    furnitureType: { id: 201, label: "制作台" },
    colors: [{ value: "20026", label: "棕色" }],
    materialTags: [
      { value: "31001", label: "金属" },
      { value: "31002", label: "木制" },
    ],
  }),
  item(2, "白色木椅", {
    rarity: 2,
    classificationTags: [{ value: "202", label: "起居" }],
    furnitureType: { id: 5, label: "椅子" },
    colors: [{ value: "20024", label: "白色" }],
    materialTags: [{ value: "31002", label: "木制" }],
  }),
  item(3, "黄色木灯", {
    rarity: 2,
    classificationTags: [{ value: "205", label: "装饰物" }],
    furnitureType: { id: 30, label: "灯具" },
    colors: [
      { value: "20005", label: "黄色" },
      { value: "20024", label: "白色" },
    ],
    materialTags: [
      { value: "31001", label: "金属" },
      { value: "31002", label: "木制" },
    ],
  }),
  item(4, "黄色金属椅", {
    rarity: 4,
    classificationTags: [{ value: "202", label: "起居" }],
    furnitureType: { id: 5, label: "椅子" },
    colors: [{ value: "20005", label: "黄色" }],
    materialTags: [{ value: "31001", label: "金属" }],
  }),
  item(5, "白色木花盆", {
    rarity: 1,
    classificationTags: [{ value: "206", label: "绿植" }],
    furnitureType: { id: 31, label: "花盆" },
    colors: [{ value: "20024", label: "白色" }],
    materialTags: [{ value: "31002", label: "木制" }],
  }),
  item(6, "未分类家具"),
  item(7, "Alpha Shelf", {
    rarity: 2,
    classificationTags: [{ value: "202", label: "起居" }],
    furnitureType: { id: 32, label: "置物架" },
    colors: [{ value: "20006", label: "蓝色" }],
    materialTags: [{ value: "31002", label: "木制" }],
  }),
];
const sets: FurnitureSet[] = [
  {
    id: 101,
    name: "木制套组",
    image: null,
    description: null,
    rarity: 2,
    seriesName: null,
    componentIds: [3, 2],
  },
  {
    id: 102,
    name: "白色套组",
    image: null,
    description: null,
    rarity: null,
    seriesName: null,
    componentIds: [2, 5],
  },
  {
    id: 103,
    name: "未知套组",
    image: null,
    description: null,
    rarity: 0,
    seriesName: null,
    componentIds: null,
  },
];
const data = { items, sets, ingredientItemsById: new Map() };

function ids(rows: { id: number }[]): number[] {
  return rows.map((row) => row.id);
}

function options(key: string) {
  return filterGroups(data).find((group) => group.key === key)!.options;
}

describe("furniture catalog", () => {
  it("区域负荷按数值双向排序，零负荷参与比较，未知值始终排末尾", () => {
    const source = {
      ...data,
      items: [
        item(1, "墙面"),
        item(2, "手工图桌", { areaLoad: 225 }),
        item(3, "生态缸", { areaLoad: 1400 }),
        item(4, "零负荷", { areaLoad: 0 }),
      ],
    };
    expect(
      ids(queryFurniture(source, "items", { ...emptyQuery(), sort: "areaLoad-asc" }).rows),
    ).toEqual([4, 2, 3, 1]);
    expect(
      ids(queryFurniture(source, "items", { ...emptyQuery(), sort: "areaLoad-desc" }).rows),
    ).toEqual([3, 2, 4, 1]);
  });

  it("按占地面积比较，等面积保持顺序，未知尺寸排末尾", () => {
    const source = {
      ...data,
      items: [
        item(1, "未知"),
        item(2, "窄桌", { size: { width: 1, depth: 4 } }),
        item(3, "方桌", { size: { width: 2, depth: 2 } }),
        item(4, "长椅", { size: { width: 3, depth: 1 } }),
      ],
    };
    expect(
      ids(queryFurniture(source, "items", { ...emptyQuery(), sort: "size-asc" }).rows),
    ).toEqual([4, 2, 3, 1]);
  });

  it("returns the complete catalog in input order for either view", () => {
    expect(queryFurniture(data, "items", emptyQuery())).toMatchObject({ total: 7, rows: items });
    expect(queryFurniture(data, "sets", emptyQuery())).toMatchObject({ total: 3, rows: sets });
    expect(queryFurniture({ items: [], sets: [] }, "items", emptyQuery()).rows).toEqual([]);
  });

  it("combines choices within a group with OR and different groups with AND", () => {
    const result = queryFurniture(data, "items", {
      ...emptyQuery(),
      colors: ["20024", "20005"],
      materialTagIds: ["31002"],
      categories: ["202", "205"],
    });
    expect(ids(result.rows)).toEqual([2, 3]);
    expect(result.total).toBe(2);
  });

  it("trims search terms and matches names case-insensitively", () => {
    expect(ids(queryFurniture(data, "items", { ...emptyQuery(), q: "  手工图桌  " }).rows)).toEqual(
      [1],
    );
    expect(ids(queryFurniture(data, "items", { ...emptyQuery(), q: "ALPHA" }).rows)).toEqual([7]);
    expect(queryFurniture(data, "items", { ...emptyQuery(), q: "不存在的家具" }).rows).toEqual([]);
  });

  it("finds overlapping memberships and ungrouped items through IDs without changing item order", () => {
    expect(ids(queryFurniture(data, "items", { ...emptyQuery(), sets: ["101"] }).rows)).toEqual([
      2, 3,
    ]);
    expect(
      ids(queryFurniture(data, "items", { ...emptyQuery(), sets: ["101", "102"] }).rows),
    ).toEqual([2, 3, 5]);
    expect(ids(queryFurniture(data, "items", { ...emptyQuery(), sets: [ungrouped] }).rows)).toEqual(
      [1, 4, 6, 7],
    );
    expect(ids(indexMembership(sets, (set) => set.componentIds).get(2)!)).toEqual([101, 102]);
    expect(queryFurniture(data, "items", { ...emptyQuery(), sets: ["103"] }).rows).toEqual([]);
  });

  it("保留缺失属性和分类选项", () => {
    expect(ids(queryFurniture(data, "items", { ...emptyQuery(), colors: [missing] }).rows)).toEqual(
      [6],
    );
    expect(
      ids(queryFurniture(data, "items", { ...emptyQuery(), rarities: [missing] }).rows),
    ).toEqual([6]);
    expect(options("colors")).toContainEqual({ value: missing, label: "未提供" });
    expect(options("rarities")).toContainEqual({ value: missing, label: "未提供" });
    expect(options("categories").map(({ value }) => value)).toEqual(["208", "202", "205", "206"]);
    expect(options("colors").filter((option) => option.value === "20024")).toHaveLength(1);
  });

  it("按路径区分同名分类，父级包含未细分家具，跨分支标签独立计数", () => {
    const root = { value: "1", label: "基础家具" };
    const other = { value: "2", label: "户外" };
    const tables = { value: "3", label: "桌子", parentValue: "1" };
    const desk = { value: "4", label: "书桌", parentValue: "3" };
    const outside = { value: "5", label: "桌子", parentValue: "2" };
    const source = {
      sets: [],
      items: [
        item(1, "书桌", { classificationTags: [root, other, tables, desk] }),
        item(2, "方桌", { classificationTags: [root, tables] }),
        item(3, "石桌", { classificationTags: [other, outside] }),
      ],
    };
    const query = (categories: string[]) =>
      queryFurniture(source, "items", { ...emptyQuery(), categories });
    const result = query(["3"]);
    expect(ids(result.rows)).toEqual([1, 2]);
    expect(result.groups[0]).toMatchObject({
      tree: true,
      selectionMode: "independent",
      options: [
        {
          ...root,
          count: 2,
          children: [
            {
              value: "3",
              label: "桌子",
              chipLabel: "基础家具 / 桌子",
              count: 2,
              children: [
                { value: "4", label: "书桌", chipLabel: "基础家具 / 桌子 / 书桌", count: 1 },
              ],
            },
          ],
        },
        {
          ...other,
          count: 2,
          children: [{ value: "5", label: "桌子", chipLabel: "户外 / 桌子", count: 1 }],
        },
      ],
    });
    expect(ids(query(["4"]).rows)).toEqual([1]);
    expect(ids(query(["4", "5"]).rows)).toEqual([1, 3]);
    expect(query(["999"]).total).toBe(3);
  });

  it("sorts rarity in both directions, preserving ties, missing values last and input data", () => {
    expect(
      ids(queryFurniture(data, "items", { ...emptyQuery(), sort: "rarity-desc" }).rows),
    ).toEqual([4, 2, 3, 7, 5, 1, 6]);
    expect(
      ids(queryFurniture(data, "items", { ...emptyQuery(), sort: "rarity-asc" }).rows),
    ).toEqual([1, 5, 2, 3, 7, 4, 6]);
    expect(ids(items)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("sorts names in either direction and filters set names and rarity", () => {
    const english = { items: [item(1, "Beta"), item(2, "Alpha")], sets: [] };
    expect(
      ids(queryFurniture(english, "items", { ...emptyQuery(), sort: "name-asc" }).rows),
    ).toEqual([2, 1]);
    expect(
      ids(queryFurniture(english, "items", { ...emptyQuery(), sort: "name-desc" }).rows),
    ).toEqual([1, 2]);
    expect(
      ids(queryFurniture(data, "sets", { ...emptyQuery(), q: "木制", rarities: ["2"] }).rows),
    ).toEqual([101]);
    expect(
      ids(queryFurniture(data, "sets", { ...emptyQuery(), rarities: [missing] }).rows),
    ).toEqual([102]);
  });
});
