import type { FlowerHybridizationSeries, PlantItem, PlantSeries } from "./model";
import { flowerSeriesRecipes } from "@loomix/schema/catalog";

export function flowerHybridizationSeries(
  series: Pick<PlantSeries, "id" | "name" | "plantIds" | "flowerHybridization">,
  itemsById: ReadonlyMap<number, Pick<PlantItem, "name" | "image" | "plantType">>,
): FlowerHybridizationSeries[] {
  if (!series.flowerHybridization) return [];
  const members = [...new Set(series.plantIds)].flatMap((id) => {
    const item = itemsById.get(id);
    return item?.plantType === "flower" ? [{ id, name: item.name, image: item.image }] : [];
  });
  const memberIds = new Set(members.map(({ id }) => id));
  const recipes = flowerSeriesRecipes(series.flowerHybridization, memberIds);
  return recipes.length ? [{ id: series.id, name: series.name, members, recipes }] : [];
}
