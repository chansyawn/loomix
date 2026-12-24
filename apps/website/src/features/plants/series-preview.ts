import { readWebsiteView } from "@/features/resources/views";
import type { PlantsTab } from "./data";

export async function loadPlantSeriesPreviews() {
  const { rows, series } = await readWebsiteView<PlantsTab<"items">>("plants/items");
  const images = new Map(rows.map(({ id, image }) => [id, image]));
  return new Map(
    series.map(({ id, plantIds }) => [id, plantIds?.map((plant) => images.get(plant))]),
  );
}
