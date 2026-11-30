import { expect, test } from "vite-plus/test";
import type { ClientIconSlot } from "../extraction/client-icons/model.ts";
import { conceptIconIndex } from "./concept-icons.ts";

test("同名家具子类有多种原图时只保留精确编号，页签按组区分", () => {
  const slot = (object: string): ClientIconSlot => ({
    table: 265,
    rowOffset: 0,
    field: 7,
    image: { reference: object, object, method: "exact_config_path" },
  });
  const first = slot("a".repeat(64));
  const second = slot("b".repeat(64));
  const icons = conceptIconIndex({
    effects: [],
    cookware: [],
    difficulties: [],
    habits: [],
    giftPreferences: [],
    clothingParts: [],
    dishes: [],
    furnitureCategories: [first, second, first].map((subcategoryIcon, index) => ({
      id: index + 1,
      name: null,
      category: "装饰",
      subcategory: "摆件",
      categoryIcon: first,
      subcategoryIcon,
    })),
    omnidexTabs: [first, second].map((icon, index) => ({
      groupId: index + 1,
      groupName: null,
      id: 1,
      name: "其他",
      icon,
    })),
  });
  expect(icons["furniture:装饰·摆件"]).toBeUndefined();
  expect(icons["furnitureSubcategory:1"]).toBe(first.image!.object);
  expect(icons["furnitureSubcategory:2"]).toBe(second.image!.object);
  expect(icons["tab:1:1"]).toBe(first.image!.object);
  expect(icons["tab:2:1"]).toBe(second.image!.object);
});
