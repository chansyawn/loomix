import { m } from "@/paraglide/messages.js";
import type { CreatureItem, CreatureSeries } from "./model.ts";
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { SeriesImage } from "@/features/omnidex/series-image";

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
      unit={m.label_unit_creatures()}
    />
  );
}
