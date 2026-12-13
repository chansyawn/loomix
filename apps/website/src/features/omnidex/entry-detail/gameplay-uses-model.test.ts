import { expect, test } from "vite-plus/test";
import { material, vignette } from "../../../../../../packages/schema/tests/fixture";
import {
  categoryExpression,
  recipeFixture,
  recipeSlot,
} from "@/features/dishes/ingredients/fixture";
import { catalogFixture, imageIndexFixture } from "../data/fixture";
import { omnidexDetailFixture } from "../data/fixture";
import { omnidexEntryLocation } from "../entry-location";
import {
  omnidexGameplayUses,
  gameplayUseSectionId,
  vignetteGameplayUses,
  visibleGameplayUseCategories,
  type GameplayUse,
} from "./gameplay-uses-model";

const use: GameplayUse = {
  key: 1,
  name: "示例",
  image: null,
  destination: { ...omnidexEntryLocation({ id: 1 }), hash: "slot-1" },
};

test("同一食材匹配多个槽位时，烹饪用途只链接一次菜肴详情", () => {
  const { catalog, gameplayTags } = catalogFixture({
    miscellaneous: [{ id: 2, name: "虾", image: null, description: null, rarity: null }],
    ingredientCategories: [
      { id: 10, name: "食材", tagName: "食材", parentId: null, itemIds: [] },
      { id: 11, name: "荤菜", tagName: "食材_荤菜", parentId: 10, itemIds: [] },
      { id: 12, name: "虾类", tagName: "食材_荤菜_虾类", parentId: 11, itemIds: [2] },
    ],
    dishes: {
      items: [
        recipeFixture(900, [
          recipeSlot(categoryExpression(12), [2]),
          recipeSlot(categoryExpression(12), [2], 2),
          { kind: "item", position: 3, itemId: 2 },
        ]),
      ],
      series: [],
    },
  });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);

  expect(omnidexGameplayUses(data, 2).cooking).toEqual([
    {
      key: 900,
      rarity: null,
      name: "菜肴900",
      image: null,
      destination: { ...omnidexEntryLocation({ id: 900 }), hash: "dish-recipe" },
    },
  ]);
});

test("同时匹配摆放物和承载物时，小栖地用途只链接一次布景详情", () => {
  const item = { ...material(2), tagIds: [10] };
  const template = vignette();
  template.requirements[0]!.support = { allTagIds: [10] };
  template.requirements[0]!.quantity.displayed = 2;
  const { catalog, gameplayTags } = catalogFixture();
  catalog.items.push(item);
  gameplayTags.tags.push({ id: 10, internalName: "矮桌", displayName: null, parentId: null });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);

  expect(vignetteGameplayUses(data, item, { templates: [template], fallbackItems: [] })).toEqual([
    {
      key: template.id,
      name: template.name,
      image: data.index.image(template.illustration),
      destination: {
        to: "/vignettes/$id",
        params: { id: String(template.id) },
        hash: "vignette-requirements",
      },
    },
  ]);
  const hash = () =>
    vignetteGameplayUses(data, item, { templates: [template], fallbackItems: [] })[0].destination
      .hash;
  template.requirements[0]!.target = { itemId: 3 };
  expect(hash()).toBe("vignette-support-1");
  template.requirements[0]!.target = { itemId: 2 };
  template.requirements[0]!.support = null;
  expect(hash()).toBe("requirement-1");
});

test("仅返回当前物品有命中的用途分类", () => {
  expect(visibleGameplayUseCategories({ crafting: [], cooking: [], vignette: [] })).toEqual([]);
  expect(visibleGameplayUseCategories({ crafting: [], cooking: [], vignette: [use] })).toEqual([
    "vignette",
  ]);
  expect(visibleGameplayUseCategories({ crafting: [use], cooking: [], vignette: [use] })).toEqual([
    "crafting",
    "vignette",
  ]);
});

test("用途分类使用固定的子锚点", () => {
  expect(gameplayUseSectionId("crafting")).toBe("gameplay-uses-crafting");
  expect(gameplayUseSectionId("cooking")).toBe("gameplay-uses-cooking");
  expect(gameplayUseSectionId("vignette")).toBe("gameplay-uses-vignette");
});
