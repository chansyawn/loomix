import { SeasonMarked } from "@/features/seasons/marks";
import { SeriesCard } from "@/features/omnidex/display/series-card";
import { m } from "@/paraglide/messages.js";
import type { CreatureSeries } from "./model";

export function CreatureSeriesCard({
  series,
  images,
  category,
}: {
  series: CreatureSeries;
  images: readonly (string | null | undefined)[];
  category?: string;
}) {
  return (
    <SeasonMarked layout="series" themeSeasons={series.themeSeasons}>
      <SeriesCard
        series={series}
        images={images}
        subtitle={
          series.creatureIds && [m.variety_count({ count: series.creatureIds.length }), category]
        }
        tone="aqua"
      />
    </SeasonMarked>
  );
}
