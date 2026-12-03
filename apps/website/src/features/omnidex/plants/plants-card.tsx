import type { PlantsData } from "./data";
type PlantItem = PlantsData["items"][number];
type PlantSeries = PlantsData["series"][number];
type PlantStock = PlantsData["stocks"][number];
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { ResourceImage } from "@/features/resources/resource-image";

export function PlantsCard({ item }: { item: PlantItem | PlantStock }) {
  const category = "stockCategory" in item ? item.stockCategory : item.category;
  const subtitle = "harvest" in item ? `${category} · 可收获${item.harvest.name}` : category;
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}

export function PlantSeriesCard({ series }: { series: PlantSeries }) {
  return (
    <CollectionDisplayCard
      collection={series}
      cover={
        <ResourceImage
          image={series.image}
          name=""
          variant="thumbnail"
          className="aspect-auto size-full"
        />
      }
      memberCount={series.plantIds?.length ?? null}
      unit="种植物"
    />
  );
}
