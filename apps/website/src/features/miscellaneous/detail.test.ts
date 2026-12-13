import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";
import { imageIndexFixture, catalogFixture } from "@/features/omnidex/data/fixture.ts";
import { projectFixtureOmnidex } from "@/features/omnidex/data/fixture.ts";
import type { FurnitureItem } from "@/features/furniture/model.ts";
import type { MiscellaneousItem } from "./model.ts";
import type { InspoCardView } from "@/features/omnidex/cards/data.ts";
import { omnidexDetailFixture } from "@/features/omnidex/data/fixture";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { omnidexGameplayUses } from "@/features/omnidex/entry-detail/gameplay-uses-model";
import { plantItemFixture, plantsDataFixture } from "@/features/plants/fixture";
import {
  categoryExpression,
  recipeFixture,
  recipeSlot,
} from "@/features/dishes/ingredients/fixture";
import { buildMiscellaneousDetail, findMiscellaneousDetail, parseMiscellaneousId } from "./detail";

const item: MiscellaneousItem = {
  id: 30031,
  name: "树胶",
  image: null,
  description: "良好的黏合剂。",
  rarity: 1,
};
const data = [item];

function furnitureFixture(
  id: number,
  recipes: Pick<InspoCardView, "id" | "craftingMaterials">[],
): FurnitureItem {
  return {
    id,
    name: `家具${id}`,
    image: null,
    description: null,
    rarity: null,
    classificationTags: [],
    furnitureType: null,
    size: null,
    colors: null,
    materialTags: [{ value: "1", label: item.name }],
    inspoCards: recipes.map((recipe) => ({
      ...recipe,
      kind: "inspoCard",
      targetId: id,
      name: `创想卡 ${recipe.id}`,
      description: null,
      inspoBoxName: null,
      inspoBoxHint: null,
      acquisitionHints: null,
      face: {
        background: { file: `assets/${"a".repeat(64)}.webp`, width: 390, height: 560 },
        foreground: `assets/${"b".repeat(64)}.webp`,
      },
    })),
  };
}

function relatedOmnidex() {
  const drop = { itemId: item.id, source: "fruit" as const };
  return catalogFixture({
    miscellaneous: [item, { ...item, id: 30032, name: "其他材料" }],
    plants: plantsDataFixture({
      items: [
        plantItemFixture({
          id: 2,
          name: "杉树",
          treeDrops: [drop, { ...drop, source: "felling" }],
        }),
        plantItemFixture({ id: 1, name: "银杏树", treeDrops: [drop] }),
        plantItemFixture({ id: 3, name: "无掉落树木" }),
      ],
      series: [],
    }),
    furniture: {
      items: [
        furnitureFixture(100, [
          { id: 11, craftingMaterials: [{ itemId: 30032, quantity: 9 }] },
          { id: 12, craftingMaterials: [{ itemId: item.id, quantity: 3 }] },
          { id: 13, craftingMaterials: [{ itemId: item.id, quantity: 5 }] },
        ]),
        furnitureFixture(101, [
          { id: 14, craftingMaterials: [{ itemId: item.id, quantity: 2 }] },
          { id: 15, craftingMaterials: [{ itemId: item.id, quantity: 2 }] },
        ]),
        furnitureFixture(103, []),
        furnitureFixture(104, [{ id: 16, craftingMaterials: null }]),
        furnitureFixture(105, [{ id: 17, craftingMaterials: [{ itemId: 100, quantity: 1 }] }]),
      ],
      sets: [],
    },
    ingredientCategories: [
      { id: 10, name: "食材", tagName: "食材", parentId: null, itemIds: [item.id] },
      { id: 11, name: "原料", tagName: "食材_原料", parentId: 10, itemIds: [item.id] },
    ],
    dishes: {
      items: [recipeFixture(900, [recipeSlot(categoryExpression(11), [item.id])])],
      series: [],
    },
  });
}

describe("miscellaneous details", () => {
  it("accepts positive safe integer IDs and rejects malformed addresses", () => {
    expect(parseMiscellaneousId("30031")).toBe(30031);
    for (const value of ["0", "-1", "1.5", "1e2", "01", "", "abc", "9007199254740992"]) {
      try {
        parseMiscellaneousId(value);
        throw new Error("Expected not found");
      } catch (error) {
        expect(isNotFound(error)).toBe(true);
      }
    }
  });

  it("loads matching records and treats unknown IDs as not found", () => {
    expect(findMiscellaneousDetail(data, "30031")).toEqual(item);
    try {
      findMiscellaneousDetail(data, "30032");
      throw new Error("Expected not found");
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
    }
  });

  it("resolves source trees in catalog order without repeating a tree for multiple drop groups", () => {
    const { catalog, gameplayTags } = relatedOmnidex();
    const collection = projectFixtureOmnidex(
      catalog,
      imageIndexFixture(catalog),
      createGameplayTagIndex(gameplayTags.tags),
    );
    const detail = buildMiscellaneousDetail(collection, item.id);
    expect(detail.sourceTrees.map((tree) => [tree.id, tree.name])).toEqual([
      [2, "杉树"],
      [1, "银杏树"],
    ]);
    expect(detail.sourceTrees.every((tree) => tree.omnidexCategory === "plants")).toBe(true);
    expect(buildMiscellaneousDetail(collection, 30032).sourceTrees).toEqual([]);
  });

  it("lists only direct furniture uses once and preserves every matching recipe's identity and quantity", () => {
    const { catalog, gameplayTags } = relatedOmnidex();
    const collection = projectFixtureOmnidex(
      catalog,
      imageIndexFixture(catalog),
      createGameplayTagIndex(gameplayTags.tags),
    );
    const detail = buildMiscellaneousDetail(collection, item.id);
    expect(
      detail.furnitureUses.map(({ furniture, recipes }) => ({ id: furniture.id, recipes })),
    ).toEqual([
      {
        id: 100,
        recipes: [
          { id: 12, quantity: 3 },
          { id: 13, quantity: 5 },
        ],
      },
      {
        id: 101,
        recipes: [
          { id: 14, quantity: 2 },
          { id: 15, quantity: 2 },
        ],
      },
    ]);
    expect(
      buildMiscellaneousDetail(collection, 30032).furnitureUses.map(
        ({ furniture }) => furniture.id,
      ),
    ).toEqual([100]);
    try {
      buildMiscellaneousDetail(collection, 999);
      throw new Error("Expected not found");
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
    }
  });

  it("材料只命中一张配方时，保留该配方的用量和跳转目标", () => {
    const { catalog, gameplayTags } = relatedOmnidex();
    const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
    expect(omnidexGameplayUses(data, 30032).crafting[0]).toMatchObject({
      destination: { hash: "recipe-11" },
      quantity: 9,
    });
    expect(omnidexGameplayUses(data, item.id).cooking[0].destination.hash).toBe("slot-1");
  });

  it("多张配方跳转到制作区块，仅用量一致时展示数量", () => {
    const { catalog, gameplayTags } = relatedOmnidex();
    const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
    const { crafting } = omnidexGameplayUses(data, item.id);
    expect(crafting.map((entry) => entry.destination)).toEqual([
      { ...omnidexEntryLocation({ id: 100 }), hash: "furniture-recipes" },
      { ...omnidexEntryLocation({ id: 101 }), hash: "furniture-recipes" },
    ]);
    expect(crafting.map((entry) => entry.quantity)).toEqual([undefined, 2]);
  });

  it("loads tree sources, furniture uses and cooking uses together from the existing resources", () => {
    const { catalog, gameplayTags } = relatedOmnidex();
    const detail = buildMiscellaneousDetail(
      projectFixtureOmnidex(
        catalog,
        imageIndexFixture(catalog),
        createGameplayTagIndex(gameplayTags.tags),
      ),
      item.id,
    );
    expect(detail.record).toEqual(item);
    expect(detail.sourceTrees.map((tree) => tree.id)).toEqual([2, 1]);
    expect(detail.furnitureUses.map(({ furniture }) => furniture.id)).toEqual([100, 101]);
    expect(detail.cooking?.dishes.map(({ dish }) => dish.id)).toEqual([900]);
  });
});
