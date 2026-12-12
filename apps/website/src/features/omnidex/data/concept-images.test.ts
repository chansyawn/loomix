import { emptyConceptIcons } from "@loomix/schema/assets";
import { expect, test } from "vite-plus/test";
import { conceptValues, indexConceptImages } from "./concept-images";

test("名称歧义只影响名称查找，页签按组隔离，空槽位和未知习性保留文字", () => {
  const images = ["a", "b", "a"].map((char) => ({
    variant: "concept-icon" as const,
    assetId: char.repeat(64),
  }));
  const rows = images.map((image, index) => ({ id: index + 1, name: "同名", image }));
  const icons = indexConceptImages(
    {
      ...emptyConceptIcons(),
      effects: [rows[0], rows[2]],
      habits: [
        { ...rows[0], name: "白天出没" },
        { ...rows[1], name: "阴天", image: null },
      ],
      omnidexTabs: rows.slice(0, 2).map((row) => ({ ...row, groupId: row.id, id: 1 })),
      furnitureCategories: rows.map(({ id, image }) => ({
        id,
        category: "装饰",
        subcategory: "摆件",
        categoryImage: null,
        subcategoryImage: image,
      })),
    },
    (ref) => ref?.assetId ?? null,
  );
  const first = { file: images[0].assetId, tone: "monochrome" };
  const second = { file: images[1].assetId, tone: "monochrome" };
  expect(icons.effects.byName.get("同名")).toEqual(first);
  expect(icons.furnitureTypes.byName.get("装饰·摆件")).toBeNull();
  expect(icons.furnitureTypes.byId.get(2)).toEqual(second);
  expect(icons.tabs.get(1)?.byId.get(1)).toEqual(first);
  expect(icons.tabs.get(2)?.byId.get(1)).toEqual(second);
  expect(
    conceptValues(
      ["白天", "阴天", "未知"].map((label, index) => ({ value: String(index + 1), label })),
      new Map([...icons.habits.byId].map(([id, icon]) => [String(id), icon])),
    ),
  ).toEqual([
    { label: "白天", icon: { file: images[0].assetId, tone: "original" } },
    { label: "阴天", icon: null },
    { label: "未知", icon: null },
  ]);
});
