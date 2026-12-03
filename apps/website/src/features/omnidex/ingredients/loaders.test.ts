import { loadCategoryDetail } from "@/features/omnidex/data/fixture";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { CreatureItem } from "@loomix/schema/website-views/omnidex/creatures/model";
import type { MiscellaneousItem } from "@loomix/schema/website-views/omnidex/miscellaneous/model";
import { catalogFixture, fixtureRequest } from "../data/fixture";
import { plantItemFixture, plantsDataFixture } from "../plants/fixture";
import { loadDishes } from "../dishes/data";
import { categoryExpression, recipeFixture, recipeSlot } from "./fixture";

function setupResources() {
  const plant = plantItemFixture({ id: 1, name: "番茄" });
  const creature: CreatureItem = {
    id: 2,
    name: "草鱼",
    image: null,
    description: null,
    quality: null,
    category: null,
    scientificName: null,
    habitValues: { activeTimes: [], activeWeather: [] },
    region: null,
    habitat: null,
    activeSeasons: null,
    activeTimes: null,
    activeWeather: null,
    sizeRange: null,
  };
  const material: MiscellaneousItem = {
    id: 3,
    name: "奶",
    image: null,
    description: null,
    quality: null,
  };
  const { catalog, gameplayTags } = catalogFixture({
    ingredientCategories: [
      { id: 10, name: "食材", tagName: "食材", parentId: null, itemIds: [1, 2, 3] },
      { id: 11, name: "素食", tagName: "食材_素菜", parentId: 10, itemIds: [1, 2, 3] },
    ],
    plants: plantsDataFixture({ items: [plant], series: [] }),
    creatures: { items: [creature], series: [] },
    miscellaneous: [material],
    dishes: {
      items: [recipeFixture(100, [recipeSlot(categoryExpression(11), [1, 2, 3])])],
      series: [],
    },
  });
  const request = vi.fn(fixtureRequest({ catalog, gameplayTags }));
  vi.stubGlobal("fetch", request);
  return request;
}

afterEach(() => vi.unstubAllGlobals());

describe("ingredient data loading", () => {
  it("shares one validated resource load with the cooking list indexes", async () => {
    const request = setupResources();
    const dishes = await loadDishes();
    expect(dishes.ingredients.itemsById.size).toBe(3);
    expect([...dishes.ingredients.dishCountsByItemId]).toEqual([
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    expect(dishes.ingredients).not.toHaveProperty("dishesByItemId");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("adds cooking usage to existing plant, creature and miscellaneous detail routes without separate requests", async () => {
    const request = setupResources();
    const plant = await loadCategoryDetail("plants", "1");
    expect(plant.kind === "item" && plant.cooking?.dishes[0].dish.id).toBe(100);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockClear();
    const creature = await loadCategoryDetail("creatures", "2");
    expect(creature.kind === "item" && creature.cooking?.dishes[0].dish.id).toBe(100);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockClear();
    const material = await loadCategoryDetail("miscellaneous", "3");
    expect(material.record.id).toBe(3);
    expect(material.cooking?.dishes[0].dish.id).toBe(100);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("keeps ingredient-backed resource failures retryable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(loadDishes()).rejects.toThrow("503");
  });
});
