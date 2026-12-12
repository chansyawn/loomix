import { describe, expect, it } from "vite-plus/test";
import type { DressUpItem } from "./model.ts";
import type { DressUpData } from "./data";
import { filterGroups, queryDressUp } from "./query";
import { dressUpSearchSchema, emptyQuery, missing, ungrouped, updateViewQuery } from "./search";

const first: DressUpItem = {
  id: 1,
  name: "白色毛衣",
  image: null,
  description: null,
  quality: 1,
  classificationTags: [{ value: "504", label: "上装" }],
  colors: [
    { value: "20024", label: "白色" },
    { value: "20006", label: "蓝色" },
  ],
  materials: [
    { value: "31003", label: "布艺" },
    { value: "31004", label: "毛线" },
  ],
  styles: [
    { value: "41001", label: "青春" },
    { value: "41002", label: "古典" },
  ],
};
const second: DressUpItem = {
  ...first,
  id: 2,
  name: "运动鞋",
  quality: 3,
  classificationTags: [{ value: "507", label: "鞋子" }],
  colors: [{ value: "20023", label: "黑色" }],
  materials: [{ value: "31005", label: "橡胶" }],
  styles: [{ value: "41003", label: "运动" }],
};

it("含中文逗号的一个颜色标签始终是一个筛选项", () => {
  const dressUp = {
    ...data,
    items: [
      {
        ...first,
        colors: [
          { value: "20001", label: "甲，乙" },
          { value: "20006", label: "蓝色" },
        ],
      },
    ],
  };
  const options = filterGroups(dressUp, "items").find((group) => group.key === "colors")!.options;
  expect(options.map(({ value }) => value).sort()).toEqual(["20001", "20006"]);
  for (const [value, total] of [
    ["20001", 1],
    ["20006", 1],
    ["甲", 0],
  ] as const)
    expect(queryDressUp(dressUp, "items", { ...emptyQuery(), colors: [value] }).total).toBe(total);
});
const third: DressUpItem = {
  ...first,
  id: 3,
  name: "未知单品",
  quality: null,
  classificationTags: [],
  colors: null,
  materials: null,
  styles: null,
};
const data: DressUpData = {
  items: [first, second, third],
  outfits: [
    {
      id: 4,
      name: "暖冬",
      quality: 2,
      image: null,
      description: null,
      outfitName: "暖冬",
      componentIds: [1],
    },
  ],
  appearances: [
    {
      id: 5,
      name: "卷发",
      image: null,
      description: null,
      quality: 0,
      classificationTags: [{ value: "508", label: "发型" }],
      unlockCards: [],
    },
  ],
  neighborOutfit: [
    {
      id: 6,
      name: "丰年连衣裙",
      image: null,
      description: null,
      quality: 1,
      slotId: 1,
      slotName: "连衣裙",
      bodyTypes: ["medium", "big"],
      priceLabel: null,
    },
    {
      id: 7,
      name: "丰年手套",
      image: "assets/icon.webp",
      description: null,
      quality: 3,
      slotId: 6,
      slotName: "手套",
      bodyTypes: ["small"],
      priceLabel: "20 友邻服饰币",
    },
  ],
  toolSkins: [
    {
      ...first,
      id: 8,
      name: "贝壳水壶",
      classificationTags: [{ value: "511", label: "工具" }],
      acquisitionHints: ["活动奖励"],
    },
    {
      ...second,
      id: 9,
      name: "星光水壶",
      classificationTags: [{ value: "511", label: "工具" }],
      acquisitionHints: null,
    },
  ],
};
const query = (patch: Partial<ReturnType<typeof emptyQuery>>) =>
  queryDressUp(data, "items", { ...emptyQuery(), ...patch }).rows.map((row) => row.id);

it("外观筛选用标签 ID 和客户端显示名", () => {
  const icon = { file: "head.webp", tone: "monochrome" as const };
  const groups = filterGroups(
    {
      ...data,
      appearances: [
        { ...data.appearances[0], classificationTags: [{ value: "5", label: "头戴物" }] },
      ],
      partIcons: new Map([["5", icon]]),
    },
    "appearances",
  );
  expect(groups.flatMap((group) => group.options)).toContainEqual({
    label: "头戴物",
    value: "5",
    icon,
  });
});
describe("dressUp queries", () => {
  it("combines groups with AND and selections within each group with OR", () => {
    expect(
      query({
        categories: ["504", "507"],
        colors: ["20024"],
        materials: ["31004"],
        styles: ["41002"],
        qualities: ["1"],
        outfits: ["4"],
      }),
    ).toEqual([1]);
    expect(query({ colors: ["20024", "20023"] })).toEqual([1, 2]);
    expect(query({ q: "  毛衣  " })).toEqual([1]);
    expect(query({ q: "不存在" })).toEqual([]);
  });
  it("filters missing attributes and ungrouped dressUp", () => {
    expect(
      query({
        categories: [missing],
        qualities: [missing],
        colors: [missing],
        materials: [missing],
        styles: [missing],
      }),
    ).toEqual([3]);
    expect(query({ outfits: [ungrouped] })).toEqual([2, 3]);
  });
  it("sorts without mutating source data and keeps missing qualities last", () => {
    expect(query({ sort: "quality-desc" })).toEqual([2, 1, 3]);
    expect(query({ sort: "quality-asc" })).toEqual([1, 2, 3]);
    expect(query({ sort: "name-desc" })).toEqual(
      [...data.items].sort((a, b) => b.name.localeCompare(a.name, "zh-CN")).map((row) => row.id),
    );
    expect(data.items).toEqual([first, second, third]);
  });
  it("supports set and appearance queries with appropriate filter options", () => {
    expect(
      queryDressUp(data, "outfits", { ...emptyQuery(), q: "冬", qualities: ["2"] }).total,
    ).toBe(1);
    expect(queryDressUp(data, "appearances", { ...emptyQuery(), categories: ["510"] }).total).toBe(
      1,
    );
    expect(filterGroups(data, "outfits").map((group) => group.key)).toEqual(["qualities"]);
    expect(filterGroups(data, "appearances").map((group) => group.key)).toEqual([
      "categories",
      "qualities",
    ]);
    expect(
      filterGroups(data, "items").find((group) => group.key === "styles")?.options,
    ).toContainEqual({ value: "41002", label: "古典" });
  });
  it("按部位和品阶筛选友邻装扮，并保留缺图条目", () => {
    const neighborQuery = (patch: Partial<ReturnType<typeof emptyQuery>>) =>
      queryDressUp(data, "neighborOutfit", { ...emptyQuery(), ...patch });
    expect(neighborQuery({ sort: "quality-desc" }).rows.map((row) => row.id)).toEqual([7, 6]);
    expect(neighborQuery({ q: " 丰年 ", categories: ["1"], qualities: ["1"] }).rows).toEqual([
      data.neighborOutfit[0],
    ]);
    expect(neighborQuery({ categories: ["1"], qualities: ["3"] }).total).toBe(0);
    expect(filterGroups(data, "neighborOutfit").map(({ key, label }) => [key, label])).toEqual([
      ["categories", "部位"],
      ["qualities", "品阶"],
    ]);
  });
  it("工具皮肤可用拼音搜索并按品阶筛选和排序", () => {
    expect(filterGroups(data, "toolSkins").map(({ key }) => key)).toEqual(["qualities"]);
    expect(
      queryDressUp(data, "toolSkins", { ...emptyQuery(), q: "shuihu", sort: "quality-desc" }).rows,
    ).toEqual([data.toolSkins[1], data.toolSkins[0]]);
    expect(queryDressUp(data, "toolSkins", { ...emptyQuery(), qualities: ["1"] }).rows).toEqual([
      data.toolSkins[0],
    ]);
  });
  it("retains independent view state and recovers malformed search parameters", () => {
    const search = dressUpSearchSchema.parse({
      view: "appearances",
      items: { q: "毛衣" },
      appearances: { categories: ["508"] },
    });
    const updated = updateViewQuery(search, { q: "卷发" });
    expect(updated.items.q).toBe("毛衣");
    expect(updated.appearances.categories).toEqual(["508"]);
    expect(
      dressUpSearchSchema.parse({
        view: "bad",
        items: { q: 42, sort: "bad", qualities: ["9", 0, "1", "1"], colors: "bad" },
        outfits: null,
      }),
    ).toMatchObject({
      view: "items",
      items: { q: "", sort: "original", qualities: ["1"], colors: [] },
      outfits: emptyQuery(),
    });
  });
});
