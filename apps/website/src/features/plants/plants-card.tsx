import { Link } from "@tanstack/react-router";
import type { PlantItem, PlantSeries } from "../omnidex-view.ts";
import type { PlantStock } from "./model";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { RecordImage } from "@/features/omnidex/record-image";
import { RecordListCard } from "@/features/omnidex/record-list-card";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { catalogEntryLocation } from "../omnidex/entry-location";

export function PlantsCard({ item }: { item: PlantItem | PlantStock }) {
  const category = "stockCategory" in item ? item.stockCategory : item.category;
  const subtitle = "harvest" in item ? `${category} · 可收获${item.harvest.name}` : category;
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}

export function PlantSeriesCard({ series }: { series: PlantSeries }) {
  const origin = useOmnidexOrigin();
  return (
    <RecordListCard
      name={series.name}
      quality={series.quality}
      image={<RecordImage key={series.image} image={series.image} name={series.name} />}
      titleLink={
        <Link {...catalogEntryLocation(series)} state={{ omnidexOrigin: origin }}>
          {series.name}
        </Link>
      }
      tags={series.plantIds === null ? null : `${series.plantIds.length} 种植物`}
    />
  );
}
