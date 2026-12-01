import type { CreatureItem, CreatureSeries } from "../omnidex-view.ts";
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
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
  return (
    <CollectionDisplayCard
      collection={series}
      cover={
        <SeriesImage
          name={series.name}
          image={series.image}
          memberIds={series.creatureIds}
          items={items}
          variant="card"
        />
      }
      memberCount={series.creatureIds?.length ?? null}
      unit="种生物"
    />
  );
}
