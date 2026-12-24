import type { FlowerBreedingImages, FlowerBreedingSeries, PlantItem, PlantSeries } from "./model";
import { flowerSeriesRecipes } from "@loomix/schema/catalog";

export function flowerBreedingSeries(
  series: Pick<PlantSeries, "id" | "name" | "plantIds" | "flowerBreeding">,
  itemsById: ReadonlyMap<number, Pick<PlantItem, "name" | "image" | "rarity" | "plantType">>,
  imagesByFlowerId: ReadonlyMap<number, FlowerBreedingImages>,
): FlowerBreedingSeries[] {
  if (!series.flowerBreeding) return [];
  const members = [...new Set(series.plantIds)].flatMap((id) => {
    const item = itemsById.get(id);
    if (item?.plantType !== "flower") return [];
    const { name, image, rarity } = item;
    return [{ id, name, image, rarity, ...imagesByFlowerId.get(id) }];
  });
  const memberIds = new Set(members.map(({ id }) => id));
  const recipes = flowerSeriesRecipes(series.flowerBreeding, memberIds);
  return recipes.length ? [{ id: series.id, name: series.name, members, recipes }] : [];
}
