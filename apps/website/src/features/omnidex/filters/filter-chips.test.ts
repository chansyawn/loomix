import { describe, expect, it } from "vite-plus/test";
import { listFilterChips } from "./filter-chips";
import type { FilterGroup } from "./filter-types";
import { missing } from "./search-fields";

const treeGroup: FilterGroup<"tags"> = {
  key: "tags",
  label: "食材标签",
  tree: true,
  options: [
    {
      value: "__category",
      label: "分类",
      selectable: false,
      children: [
        {
          value: "vegetarian",
          label: "素食",
          chipLabel: "分类 · 素食",
          children: [
            {
              value: "vegetables",
              label: "蔬菜类",
              chipLabel: "分类 · 素食 / 蔬菜类",
              children: [
                {
                  value: "tomato",
                  label: "番茄",
                  chipLabel: "分类 · 素食 / 蔬菜类 / 番茄",
                },
              ],
            },
            {
              value: "fruit",
              label: "水果类",
              chipLabel: "分类 · 素食 / 水果类",
            },
            {
              value: "reference",
              label: "引用类别",
              chipLabel: "分类 · 素食 / 引用类别",
            },
          ],
        },
      ],
    },
    {
      value: "__color",
      label: "颜色",
      selectable: false,
      children: [{ value: "red", label: "红色", chipLabel: "颜色 · 红色" }],
    },
  ],
};

function renderChips(selected: string[]) {
  let next: string[] | null = null;
  const chips = listFilterChips([treeGroup], { tags: selected }, (_key, values) => {
    next = values;
  });
  return { chips, next: () => next };
}

describe("filter chips", () => {
  it("简写可独立理解的选项，保留数值和缺失值的分组信息", () => {
    const groups: FilterGroup<"rarities" | "flowerColors" | "series" | "harvestCounts">[] = [
      {
        key: "rarities",
        label: "稀有度",
        options: [
          { value: "0", label: "普通" },
          { value: missing, label: "无" },
        ],
      },
      { key: "flowerColors", label: "花色", options: [{ value: "22", label: "红色" }] },
      { key: "series", label: "所属系列", options: [{ value: "13", label: "小麦" }] },
      { key: "harvestCounts", label: "收获茬数", options: [{ value: "3", label: "3" }] },
    ];
    const chips = listFilterChips(
      groups,
      { rarities: ["0", missing], flowerColors: ["22"], series: ["13"], harvestCounts: ["3"] },
      () => {},
    );
    expect(chips.map((chip) => chip.shortLabel ?? chip.label)).toEqual([
      "普通",
      "稀有度：无",
      "红色",
      "小麦",
      "收获茬数：3",
    ]);
    expect(chips[0].label).toBe("稀有度：普通");
  });

  it("不同分组同时选中同名选项时显示完整分组", () => {
    const groups: FilterGroup<"colors" | "sets">[] = [
      { key: "colors", label: "颜色", options: [{ value: "1", label: "薄荷绿" }] },
      { key: "sets", label: "套装", options: [{ value: "2", label: "薄荷绿" }] },
    ];
    const chips = listFilterChips(groups, { colors: ["1"], sets: ["2"] }, () => {});
    expect(chips.map((chip) => chip.shortLabel ?? chip.label)).toEqual([
      "颜色：薄荷绿",
      "套装：薄荷绿",
    ]);
  });

  it("shows only the highest fully selected tree node", () => {
    const { chips } = renderChips([
      "vegetarian",
      "vegetables",
      "tomato",
      "fruit",
      "reference",
      "red",
    ]);

    expect(chips.map((chip) => chip.label)).toEqual([
      "食材标签：分类 · 素食",
      "食材标签：颜色 · 红色",
    ]);
  });

  it("removes a summarized parent and its entire subtree", () => {
    const { chips, next } = renderChips([
      "vegetarian",
      "vegetables",
      "tomato",
      "fruit",
      "reference",
      "red",
    ]);

    chips[0].remove();
    expect(next()).toEqual(["red"]);
  });

  it("shows complete child branches without the partially selected parent", () => {
    const { chips } = renderChips(["vegetarian", "vegetables", "tomato", "fruit"]);

    expect(chips.map((chip) => chip.label)).toEqual([
      "食材标签：分类 · 素食 / 蔬菜类",
      "食材标签：分类 · 素食 / 水果类",
    ]);
  });

  it("keeps plain filter chips unchanged", () => {
    const group: FilterGroup<"tags"> = {
      key: "tags",
      label: "标签",
      options: [
        { value: "first", label: "第一项" },
        { value: "second", label: "第二项" },
      ],
    };
    let next: string[] | null = null;
    const chips = listFilterChips([group], { tags: ["first", "second"] }, (_key, values) => {
      next = values;
    });

    expect(chips.map((chip) => chip.label)).toEqual(["标签：第一项", "标签：第二项"]);
    chips[0].remove();
    expect(next).toEqual(["second"]);
  });
});
