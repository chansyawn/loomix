import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { CreatureItem } from "@/features/creatures/model";
import type { MiscellaneousItem } from "@/features/miscellaneous/model";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { plantItemFixture, plantsDataFixture } from "@/features/plants/fixture";
import { prepareOmnidexEntry } from "@/features/omnidex/entry-detail/entry-request";
import { loadDishes } from "../data";
import { categoryExpression, recipeFixture, recipeSlot } from "./fixture";

function setupResources() {
  const plant = plantItemFixture({ id: 1, name: "番茄" });
  const creature: CreatureItem = {
    id: 2,
    name: "草鱼",
    image: null,
    description: null,
    rarity: null,
    classificationTags: [],
    scientificName: null,
    habitValues: { activeTimes: [], activeWeather: [] },
    region: null,
    habitat: null,
    activeSeasons: null,
    activeTimes: null,
    activeWeather: null,
    size: null,
  };
  const material: MiscellaneousItem = {
    id: 3,
    name: "奶",
    image: null,
    description: null,
    rarity: null,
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
  it("loads the ingredient tab from its own document", async () => {
    const request = setupResources();
    const dishes = await loadDishes("ingredients");
    expect(dishes.rows).toHaveLength(3);
    expect(dishes.rows.every((row) => row.recipeCount === 1)).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("adds cooking usage to existing plant, creature and miscellaneous detail routes from one document each", async () => {
    const request = setupResources();
    const plant = (await prepareOmnidexEntry("1").request).uses;
    expect(plant?.cooking[0]?.key).toBe(100);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockClear();
    const creature = (await prepareOmnidexEntry("2").request).uses;
    expect(creature?.cooking[0]?.key).toBe(100);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockClear();
    const material = (await prepareOmnidexEntry("3").request).uses;
    expect(material?.cooking[0]?.key).toBe(100);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("keeps ingredient-backed resource failures retryable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(loadDishes("items")).rejects.toThrow("503");
  });
});
