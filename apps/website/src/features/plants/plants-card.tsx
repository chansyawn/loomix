import type { PlantItem, PlantSeries } from "../omnidex-view.ts";
import type { PlantStock } from "./model";
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { RecordImage } from "@/features/omnidex/record-image";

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
        <RecordImage
          key={series.image}
          image={series.image}
          name=""
          background="none"
          className="aspect-auto size-full"
        />
      }
      memberCount={series.plantIds?.length ?? null}
      unit="种植物"
    />
  );
}
