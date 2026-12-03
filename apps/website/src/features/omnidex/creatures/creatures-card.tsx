import type {
  CreatureItem,
  CreatureSeries,
} from "@loomix/schema/website-views/omnidex/creatures/model";
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { SeriesImage } from "../series-image";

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
