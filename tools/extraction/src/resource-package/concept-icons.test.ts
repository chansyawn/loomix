import { expect, test } from "vite-plus/test";
import type { ClientIconSlot } from "../extraction/client-icons/model.ts";
import { conceptIconIndex } from "./concept-icons.ts";

test("投影保留同名家具子类的每行原图和页签组编号", () => {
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
    dressUpParts: [],
    fertilizer: [],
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
  expect(icons.furnitureCategories.map((row) => row.subcategoryImage?.assetId)).toEqual([
    first.image!.object,
    second.image!.object,
    first.image!.object,
  ]);
  expect(icons.omnidexTabs.map((row) => [row.groupId, row.id, row.image?.assetId])).toEqual([
    [1, 1, first.image!.object],
    [2, 1, second.image!.object],
  ]);
});
