import { readPage } from "@/features/resources/reader";
import type { PlantListView } from "@loomix/schema/website-views/documents";

export type PlantsData = PlantListView;

export async function loadPlants(): Promise<PlantsData> {
  const { categoryIcons, itemRefs, ...data } = await readPage("lists/plants");
  return { ...data, categoryIcons: new Map(categoryIcons), itemRefs: new Map(itemRefs) };
}
