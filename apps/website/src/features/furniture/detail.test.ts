import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";
import {
  omnidexDetailFixture,
  catalogFixture,
  imageIndexFixture,
} from "@/features/omnidex/data/fixture.ts";
import type { FurnitureItem, FurnitureSet } from "./model.ts";
import { projectFurnitureList } from "./data";
import { furnitureDetail } from "./detail";
import { queryFurniture } from "./query";
import { emptyQuery } from "./search";
import { omnidexEntryDetail } from "@/features/omnidex/entry-detail/model";

const first: FurnitureItem = {
  id: 1,
  name: "木椅",
  image: null,
  rarity: null,
  description: null,
  classificationTags: [],
  furnitureType: null,
  areaLoad: null,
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
  it("家具单品保留自身字段", () => {
    expect(furnitureDetail(data, "items", 1)).toMatchObject({
      kind: "item",
      record: { id: first.id, name: first.name, image: first.image, inspoCards: [] },
      recipes: [],
    });
  });
  it("多张创想卡分别标记材料缺失，套组成员省去单卡贴纸", () => {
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
    const collection = furnitureDetail(recipeData, "sets", set.id);
    expect(collection).toHaveProperty("items.1.id", first.id);
    expect(collection).not.toHaveProperty("items.1.inspoCard");
    expect(collection).toHaveProperty("items.1.aliases", ["创想卡 10", "创想卡 11", "创想卡 12"]);
    const list = projectFurnitureList(recipeData);
    expect(queryFurniture(list, "items", { ...emptyQuery(), q: "创想卡" }).rows).toMatchObject([
      { id: first.id },
    ]);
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
            second,
          ],
          sets: [{ ...set, componentIds: [first.id, second.id] }],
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
      const list = projectFurnitureList(detail.view.furniture);
      const query = { ...emptyQuery(), q: "创想卡：木椅" };
      expect(queryFurniture(list, "items", query).rows).toMatchObject([{ id: first.id }]);
      const collection = omnidexEntryDetail(detail, set.id).detail;
      expect(collection).toMatchObject({
        kind: "set",
        items: [
          {
            id: first.id,
            inspoCard: {
              id: 10,
              name: "创想卡：木椅",
              card: {
                kind: "inspoCard",
                targetId: first.id,
                face: { background: { file: background.file }, foreground: image ?? foreground },
              },
            },
          },
          { id: second.id },
        ],
      });
      const group = omnidexEntryDetail(detail, second.id).memberRelations.groups[0];
      expect(group.items).toHaveLength(1);
      expect(collection).toHaveProperty("items.0", group.items[0]);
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
