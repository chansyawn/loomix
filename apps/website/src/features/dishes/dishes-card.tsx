import type { DishItem, DishSeries } from "../omnidex-view.ts";
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { SeriesImage } from "../omnidex/series-image";

export function DishSeriesCard({ series, items }: { series: DishSeries; items: DishItem[] }) {
  return (
    <CollectionDisplayCard
      collection={series}
      cover={
        <SeriesImage
          name={series.name}
          image={series.image}
          memberIds={series.dishIds}
          items={items}
          variant="card"
        />
      }
      memberCount={series.dishIds?.length ?? null}
      unit="道菜肴"
    />
  );
}
