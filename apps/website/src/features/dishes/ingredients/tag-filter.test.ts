import { describe, expect, it } from "vite-plus/test";
import { listFilterChips } from "@/features/omnidex/filters/filter-chips";
import { flattenFilterOptions } from "@/features/omnidex/filters/filter-types";
import { createWebsiteTagIndex } from "@/features/omnidex/data/website-tags";
import { ingredientsFixture, ingredientFixtureTags } from "./fixture";
import { createIngredientTagSource } from "./tag-source";
import {
  acceptIngredientTagIds,
  dishIngredientTagCounts,
  ingredientFilterGroups,
  ingredientUsageTags,
  ingredientLeafTags,
  ingredientSelectedIds,
  ingredientTagCounts,
  ingredientTagMatcher,
  normalizeIngredientSelection,
} from "./tag-filter";
import type { IngredientTagSelection } from "./tag-filter";

function selection(
  categories: string[] = [],
  colors: string[] = [],
  rarities: string[] = [],
): IngredientTagSelection {
  return {
    ingredientCategories: categories,
    ingredientColors: colors,
    ingredientQualities: rarities,
  };
}

describe("ingredient tag filtering", () => {
  it("新增分支按编号归入分类，跳过未公开父级，已引用的不宜食用标签参与展示", () => {
    const index = createWebsiteTagIndex([
      ...ingredientFixtureTags,
      { id: 50, internalName: "新分类", parentId: 1, displayName: "新分类" },
      { id: 51, internalName: "中间层", parentId: 50, displayName: null },
      { id: 52, internalName: "子项", parentId: 51, displayName: "子项" },
    ]);
    const source = createIngredientTagSource(index, [
      { id: 1, tagIds: [52] },
      { id: 2, tagIds: [40, 52] },
    ]);
    expect(source.groupRootIds.ingredientCategories).toEqual([40, 50]);
    expect(source.byId.get(52)?.parentId).toBe(50);
    expect(source.itemIds).toEqual([2, 1]);
    expect(ingredientUsageTags(source, 2).map(({ id }) => id)).toEqual([40, 50, 52]);
    expect(ingredientLeafTags(source, 2).map(({ id }) => id)).toEqual([40, 52]);
    expect(ingredientTagMatcher(source, selection(["50"]))(1)).toBe(true);
  });

  it("builds three independently selectable groups with pruned tags", () => {
    const { data } = ingredientsFixture();
    const counts = ingredientTagCounts(data.tagSource, data.itemsById.values());
    const groups = ingredientFilterGroups(data.tagSource, counts);

    expect(groups.map((group) => group.label)).toEqual(["分类", "颜色", "食材品质"]);
    expect(groups.map((group) => group.key)).toEqual([
      "ingredientCategories",
      "ingredientColors",
      "ingredientQualities",
    ]);
    expect(groups.every((group) => group.tree && group.selectionMode === "independent")).toBe(true);
    expect(groups[0].description).toBeTruthy();

    const categories = flattenFilterOptions(groups[0].options);
    const colors = flattenFilterOptions(groups[1].options);
    const rarities = flattenFilterOptions(groups[2].options);
    expect(groups[0].options.map((option) => option.label)).toEqual(["素食", "荤菜"]);
    expect(categories.find((option) => option.value === "13")).toMatchObject({
      label: "虾类",
      chipLabel: "荤菜 / 虾类",
      count: 2,
    });
    expect(categories.find((option) => option.value === "11")?.chipLabel).toBe(
      "素食 / 蔬菜类 / 番茄",
    );
    expect(colors.map((option) => option.label)).toEqual(["红色蔬菜"]);
    expect(colors[0].chipLabel).toBe("红色蔬菜");
    expect(rarities.map((option) => option.label)).toEqual(["特优"]);
    expect(rarities[0].chipLabel).toBe("特优");
    expect([...categories, ...colors, ...rarities].some((option) => option.value === "40")).toBe(
      false,
    );
  });

  it("disables options with zero matches in the current result set", () => {
    const { data } = ingredientsFixture();
    const counts = ingredientTagCounts(data.tagSource, data.itemsById.values());
    counts.delete(12);
    const [categories] = ingredientFilterGroups(data.tagSource, counts).map((group) =>
      flattenFilterOptions(group.options),
    );
    expect(categories.find((option) => option.value === "12")).toMatchObject({
      count: 0,
      disabled: true,
    });
  });

  it("matches alternatives inside a group and intersections across groups", () => {
    const { data } = ingredientsFixture();
    const matching = (values: IngredientTagSelection) =>
      [...data.itemsById.keys()].filter((itemId) =>
        ingredientTagMatcher(data.tagSource, values)(itemId),
      );

    expect(matching(selection())).toEqual([1, 2, 3, 4, 5, 6]);
    expect(matching(selection(["2"]))).toEqual([1, 2, 3, 4]);
    expect(matching(selection(["13", "12"]))).toEqual([4, 5, 6]);
    expect(matching(selection(["13"], [], ["31"]))).toEqual([6]);
    expect(matching(selection(["999"]))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("drops unknown, structural, hidden and cross-group IDs", () => {
    const { data } = ingredientsFixture();
    expect(
      acceptIngredientTagIds(data.tagSource, "ingredientCategories", [
        "2",
        "20",
        "30",
        "40",
        "999",
        "invalid",
      ]),
    ).toEqual(["2"]);
    expect(acceptIngredientTagIds(data.tagSource, "ingredientColors", ["21", "11"])).toEqual([
      "21",
    ]);
    expect(
      normalizeIngredientSelection(data.tagSource, selection(["2"], ["21", "999"], ["31", "31"])),
    ).toEqual(selection(["2"], ["21"], ["31"]));
    expect(ingredientSelectedIds(selection(["2"], ["21"], ["31"]))).toEqual([2, 21, 31]);
  });

  it("labels chips with the group name and path", () => {
    const { data } = ingredientsFixture();
    const counts = ingredientTagCounts(data.tagSource, data.itemsById.values());
    const groups = ingredientFilterGroups(data.tagSource, counts);
    const chips = listFilterChips(groups, selection(["2"], ["21"], ["31"]), () => {});

    expect(chips.map((chip) => chip.label)).toEqual([
      "分类：素食",
      "颜色：红色蔬菜",
      "食材品质：特优",
    ]);
  });

  it("counts each ingredient tag from dishes only once", () => {
    const { data, input } = ingredientsFixture();
    const counts = dishIngredientTagCounts(
      data.tagSource,
      data.ingredientCandidatesByDishId,
      input.dishes.items,
    );
    expect(counts.get(11)).toBe(2);
    expect(counts.get(13)).toBe(1);
    expect(counts.get(31)).toBe(3);
  });

  it("菜肴计数由同一种候选食材满足其他组条件，不跨候选拼接", () => {
    const { data, input } = ingredientsFixture();
    const counts = dishIngredientTagCounts(
      data.tagSource,
      data.ingredientCandidatesByDishId,
      input.dishes.items,
      selection(["12"], [], ["31"]),
    );
    expect(counts.get(11)).toBe(2);
    expect(counts.get(13)).toBe(1);
    expect(counts.has(12)).toBe(false);
    expect(counts.has(31)).toBe(false);
  });
});

it("筛选项与摘要使用食材同名分类的范围，普通子项保留简短路径", () => {
  const tags = createWebsiteTagIndex([
    { id: 1, internalName: "食材", displayName: "食材", parentId: null },
    { id: 2, internalName: "食材_素菜", displayName: "素食", parentId: 1 },
    { id: 3, internalName: "食材_谷物", displayName: "谷物", parentId: 2 },
    { id: 4, internalName: "食材_小麦", displayName: "谷物", parentId: 3 },
    { id: 5, internalName: "食材_玉米", displayName: "玉米", parentId: 3 },
  ]);
  const source = createIngredientTagSource(tags, [
    { id: 10, tagIds: [4] },
    { id: 11, tagIds: [5] },
  ]);
  const options = flattenFilterOptions(ingredientFilterGroups(source, new Map())[0].options);
  expect(options).toMatchObject([
    { value: "2", chipLabel: "素食" },
    { value: "3", label: "谷物（大类）", chipLabel: "素食 / 谷物（大类）" },
    { value: "4", label: "谷物（子类）", chipLabel: "素食 / 谷物（子类）" },
    { value: "5", label: "玉米", chipLabel: "素食 / 谷物 / 玉米" },
  ]);
});
