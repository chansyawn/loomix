import type { FlowerBreedingSeries, PlantItem, PlantSeries } from "./model";
import { flowerSeriesRecipes } from "@loomix/schema/catalog";

export function flowerBreedingSeries(
  series: Pick<PlantSeries, "id" | "name" | "plantIds" | "flowerBreeding">,
  itemsById: ReadonlyMap<number, Pick<PlantItem, "name" | "image" | "rarity" | "plantType">>,
): FlowerBreedingSeries[] {
  if (!series.flowerBreeding) return [];
  const members = [...new Set(series.plantIds)].flatMap((id) => {
    const item = itemsById.get(id);
    return item?.plantType === "flower"
      ? [{ id, name: item.name, image: item.image, rarity: item.rarity }]
      : [];
  });
  const memberIds = new Set(members.map(({ id }) => id));
  const recipes = flowerSeriesRecipes(series.flowerBreeding, memberIds);
  return recipes.length ? [{ id: series.id, name: series.name, members, recipes }] : [];
}
