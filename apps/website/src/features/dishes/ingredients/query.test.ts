import { describe, expect, it } from "vite-plus/test";
import { flattenFilterOptions } from "@/features/omnidex/filters/filter-types";
import { projectIngredientBrowse } from "./model";
import { ingredientsFixture } from "./fixture";
import { queryIngredients } from "./query";
import { ingredientsQuerySchema } from "./search";

describe("ingredient browsing and filtering", () => {
  it("starts with every concrete ingredient in category-first order", () => {
    const data = projectIngredientBrowse(ingredientsFixture().data);
    const result = queryIngredients(data, ingredientsQuerySchema.parse({}));
    expect(result.active).toBe(false);
    expect(result.items.map((item) => item.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("searches concrete ingredient names without matching category names", () => {
    const data = projectIngredientBrowse(ingredientsFixture().data);
    const result = queryIngredients(data, ingredientsQuerySchema.parse({ q: " fan qie " }));
    expect(result.items.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(queryIngredients(data, ingredientsQuerySchema.parse({ q: "水果类" })).items).toEqual([]);
  });

  it("combines groups while accepting alternatives inside each group", () => {
    const data = projectIngredientBrowse(ingredientsFixture().data);
    expect(
      queryIngredients(
        data,
        ingredientsQuerySchema.parse({
          ingredientCategories: ["10"],
          ingredientColors: ["21"],
          ingredientQualities: ["31"],
        }),
      ).items.map((item) => item.id),
    ).toEqual([2]);
    expect(
      queryIngredients(
        data,
        ingredientsQuerySchema.parse({ ingredientCategories: ["999"] }),
      ).items.map((item) => item.id),
    ).toEqual([1, 2, 3, 4, 5, 6]);
    expect(
      queryIngredients(
        data,
        ingredientsQuerySchema.parse({ ingredientCategories: ["2"] }),
      ).items.map((item) => item.id),
    ).toEqual([1, 2, 3, 4]);
    expect(
      queryIngredients(
        data,
        ingredientsQuerySchema.parse({ ingredientCategories: ["13", "12"] }),
      ).items.map((item) => item.id),
    ).toEqual([4, 5, 6]);
    expect(
      queryIngredients(
        data,
        ingredientsQuerySchema.parse({ ingredientCategories: ["13"], ingredientQualities: ["31"] }),
      ).items.map((item) => item.id),
    ).toEqual([6]);
  });

  it("builds three groups and disables options outside the current search", () => {
    const data = projectIngredientBrowse(ingredientsFixture().data);
    const result = queryIngredients(
      data,
      ingredientsQuerySchema.parse({ q: "fq", ingredientQualities: ["31"] }),
    );
    expect(result.items.map((item) => item.id)).toEqual([2]);
    const { groups } = result;
    expect(groups.map((group) => group.label)).toEqual(["分类", "颜色", "食材品质"]);
    const options = flattenFilterOptions(groups[0].options);
    expect(options.find((option) => option.value === "13")).toMatchObject({
      chipLabel: "荤菜 / 虾类",
      count: 0,
      disabled: true,
    });
    expect(options.find((option) => option.value === "11")).toMatchObject({
      chipLabel: "素食 / 蔬菜类 / 番茄",
      count: 1,
    });
  });

  it("奇季与食材标签按对方筛选后的结果计数，同一物品只列一次", () => {
    const { data } = ingredientsFixture();
    const first = { id: 1, name: "沐雪季", image: null };
    const second = { id: 2, name: "另一季", image: null };
    data.itemsById.get(1)!.themeSeasons = [first, second];
    data.itemsById.get(2)!.themeSeasons = [second];
    data.itemsById.get(5)!.themeSeasons = [first];
    const browse = projectIngredientBrowse(data);
    const result = queryIngredients(
      browse,
      ingredientsQuerySchema.parse({
        ingredientCategories: ["11"],
        themeSeasons: ["1", "999"],
      }),
    );
    expect(result.query.themeSeasons).toEqual(["1"]);
    expect(result.items.map((item) => item.id)).toEqual([1]);
    expect(result.groups.find((group) => group.key === "themeSeasons")?.options).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: "1", count: 1 }),
        expect.objectContaining({ value: "2", count: 2 }),
      ]),
    );
    expect(
      flattenFilterOptions(result.groups[0].options).find((option) => option.value === "13")?.count,
    ).toBe(1);
    const both = queryIngredients(
      browse,
      ingredientsQuerySchema.parse({ themeSeasons: ["1", "2"] }),
    );
    expect(both.items.map((item) => item.id)).toEqual([1, 2, 5]);
  });

  it("sorts by unique associated dish counts without reordering source data", () => {
    const data = projectIngredientBrowse(ingredientsFixture().data);
    expect(
      queryIngredients(data, ingredientsQuerySchema.parse({ sort: "recipes-desc" })).items[0].id,
    ).toBe(1);
    const counts = queryIngredients(
      data,
      ingredientsQuerySchema.parse({ sort: "recipes-asc" }),
    ).items.map((item) => data.recipeCounts.get(item.id) ?? 0);
    expect(counts).toEqual([...counts].sort((left, right) => left - right));
    const names = queryIngredients(
      data,
      ingredientsQuerySchema.parse({ sort: "name-desc" }),
    ).items.map((item) => item.name);
    expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a, "zh-CN")));
    expect([...data.itemsById.keys()]).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("returns an empty result for unknown names", () => {
    const result = queryIngredients(
      projectIngredientBrowse(ingredientsFixture().data),
      ingredientsQuerySchema.parse({ q: "不存在的食材" }),
    );
    expect(result.items).toEqual([]);
  });
});
