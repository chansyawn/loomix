import { catalogEntryLocation } from "@/features/omnidex/entry-location";
import { Link } from "@tanstack/react-router";
import type { CreatureItem, CreatureSeries } from "../omnidex-view.ts";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { RecordListCard } from "@/features/omnidex/record-list-card";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { SeriesImage } from "../omnidex/series-image";

export function CreaturesCard({ item }: { item: CreatureItem }) {
  return <ItemDisplayCard item={item} subtitle={item.category} />;
}

export function CreatureSeriesCard({
  series,
  items,
}: {
  series: CreatureSeries;
  items: CreatureItem[];
}) {
  const origin = useOmnidexOrigin();
  return (
    <RecordListCard
      name={series.name}
      quality={series.quality}
      image={
        <SeriesImage
          name={series.name}
          image={series.image}
          memberIds={series.creatureIds}
          items={items}
        />
      }
      titleLink={
        <Link {...catalogEntryLocation(series)} state={{ omnidexOrigin: origin }}>
          {series.name}
        </Link>
      }
      tags={series.creatureIds === null ? null : `${series.creatureIds.length} 种生物`}
    />
  );
}
