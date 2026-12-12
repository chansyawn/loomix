import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";
import {
  omnidexDetailFixture,
  catalogFixture,
  imageIndexFixture,
} from "@/features/omnidex/data/fixture.ts";
import type { FurnitureItem, FurnitureSet } from "./model.ts";
import { furnitureDetail, parseFurnitureId } from "./detail";

const first: FurnitureItem = {
  id: 1,
  name: "木椅",
  image: null,
  rarity: null,
  description: null,
  classificationTags: [],
  furnitureType: null,
  size: null,
  colors: null,
  materialTags: null,
  inspoCards: [],
};
const second: FurnitureItem = { ...first, id: 2, name: "木桌" };
const set: FurnitureSet = {
  id: 3,
  name: "木制套组",
  image: null,
  rarity: null,
  description: null,
  seriesName: null,
  componentIds: [2, 1],
};
const ingredientItemsById = new Map([
  [
    1,
    {
      id: 1,
      name: "木椅",
      image: null,
      description: null,
      rarity: null,
      omnidexCategory: "furniture" as const,
    },
  ],
  [
    2,
    {
      id: 2,
      name: "木桌",
      image: null,
      description: null,
      rarity: null,
      omnidexCategory: "furniture" as const,
    },
  ],
]);
const data = {
  items: [first, second],
  sets: [set, { ...set, id: 4, componentIds: [1] }],
  ingredientItemsById,
};

describe("furniture details", () => {
  it("accepts positive safe integer IDs and rejects malformed addresses", () => {
    expect(parseFurnitureId("1")).toBe(1);
    for (const value of ["0", "-1", "1.5", "1e2", "01", "", "abc", "9007199254740992"]) {
      try {
        parseFurnitureId(value);
        throw new Error("Expected not found");
      } catch (error) {
        expect(isNotFound(error)).toBe(true);
      }
    }
  });
  it("家具单品保留自身字段", () => {
    expect(furnitureDetail(data, "items", 1)).toMatchObject({
      kind: "item",
      record: { id: first.id, name: first.name, image: first.image, inspoCards: [] },
      recipes: [],
    });
  });
  it("省略未收录的制作材料并标记清单不完整", () => {
    const recipeData = {
      ...data,
      items: [
        {
          ...first,
          inspoCards: [
            {
              id: 10,
              kind: "inspoCard" as const,
              targetId: 1,
              name: "创想卡 10",
              description: null,
              inspoBoxName: null,
              inspoBoxHint: null,
              acquisitionHints: null,
              face: { background: null, foreground: null },
              craftingMaterials: [
                { itemId: 2, quantity: 3 },
                { itemId: 99, quantity: 1 },
              ],
            },
            {
              id: 11,
              kind: "inspoCard" as const,
              targetId: 1,
              name: "创想卡 11",
              description: null,
              inspoBoxName: null,
              inspoBoxHint: null,
              acquisitionHints: null,
              face: { background: null, foreground: null },
              craftingMaterials: null,
            },
            {
              id: 12,
              kind: "inspoCard" as const,
              targetId: 1,
              name: "创想卡 12",
              description: null,
              inspoBoxName: null,
              inspoBoxHint: null,
              acquisitionHints: null,
              face: { background: null, foreground: null },
              craftingMaterials: [{ itemId: 99, quantity: 1 }],
            },
          ],
        },
        second,
      ],
    };
    expect(furnitureDetail(recipeData, "items", 1)).toMatchObject({
      recipes: [
        {
          id: 10,
          craftingMaterials: [{ itemId: 2, quantity: 3, item: { name: "木桌" } }],
          craftingMaterialsIncomplete: true,
        },
        { id: 11, craftingMaterials: null, craftingMaterialsIncomplete: false },
        { id: 12, craftingMaterials: [], craftingMaterialsIncomplete: true },
      ],
    });
  });
  it("创想卡优先使用产物图标，缺失时使用卡片图标", () => {
    const background = { file: `assets/${"c".repeat(64)}.webp`, width: 390, height: 560 };
    const foreground = `assets/${"d".repeat(64)}.webp`;
    const productIcon = `assets/${"e".repeat(64)}.webp`;
    for (const image of [productIcon, null]) {
      const fixture = catalogFixture({
        furniture: {
          ...data,
          items: [
            {
              ...first,
              image,
              rarity: 1,
              inspoCards: [
                {
                  id: 10,
                  kind: "inspoCard" as const,
                  targetId: 1,
                  name: "创想卡：木椅",
                  description: null,
                  inspoBoxName: null,
                  inspoBoxHint: null,
                  acquisitionHints: null,
                  craftingMaterials: null,
                  face: { background, foreground },
                },
              ],
            },
          ],
          sets: [],
        },
      });
      const detail = omnidexDetailFixture(
        fixture.catalog,
        imageIndexFixture(fixture.catalog),
        fixture.gameplayTags,
      );
      expect(detail.view.furniture.items[0]).toMatchObject({
        inspoCards: [
          {
            name: "创想卡：木椅",
            face: { background: { file: background.file }, foreground: image ?? foreground },
          },
        ],
      });
    }
  });
  it("preserves member order and distinguishes unavailable from empty members", () => {
    expect(furnitureDetail(data, "sets", 3)).toMatchObject({
      items: [{ id: second.id }, { id: first.id }],
    });
    expect(
      furnitureDetail({ ...data, sets: [{ ...set, componentIds: null }] }, "sets", 3),
    ).toMatchObject({ items: null });
    expect(
      furnitureDetail({ ...data, sets: [{ ...set, componentIds: [] }] }, "sets", 3),
    ).toMatchObject({ items: [] });
  });
  it("treats missing records and IDs of the wrong kind as not found", () => {
    for (const [view, id] of [
      ["items", 3],
      ["sets", 1],
      ["items", 999],
    ] as const) {
      try {
        furnitureDetail(data, view, id);
        throw new Error("Expected not found");
      } catch (error) {
        expect(isNotFound(error)).toBe(true);
      }
    }
  });
});
