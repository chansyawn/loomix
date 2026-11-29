import type { FlowerHybridizationSeries, PlantItem, PlantSeries } from "./model";

export function flowerHybridizationSeries(
  series: Pick<PlantSeries, "id" | "name" | "plantIds" | "flowerHybridization">,
  itemsById: ReadonlyMap<number, Pick<PlantItem, "name" | "image" | "category">>,
): FlowerHybridizationSeries[] {
  if (!series.flowerHybridization) return [];
  const members = [...new Set(series.plantIds)].flatMap((id) => {
    const item = itemsById.get(id);
    return item?.category === "花" ? [{ id, name: item.name, image: item.image }] : [];
  });
  const memberIds = new Set(members.map(({ id }) => id));
  const recipes = series.flowerHybridization.filter(
    ({ parentItemIds, productItemId }) =>
      memberIds.has(productItemId) && parentItemIds.every((id) => memberIds.has(id)),
  );
  return recipes.length ? [{ id: series.id, name: series.name, members, recipes }] : [];
}
