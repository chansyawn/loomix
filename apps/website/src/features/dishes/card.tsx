import { m } from "@/paraglide/messages.js";
import type { DishesTab } from "./data";
import { CollectionDisplayCard } from "@/features/omnidex/display/collection-display-card";
import { SeriesPreviewImage } from "@/features/omnidex/display/series-image";

export function DishSeriesCard({ series }: { series: DishesTab<"series">["rows"][number] }) {
  return (
    <CollectionDisplayCard
      collection={series}
      cover={
        <SeriesPreviewImage
          name={series.name}
          image={series.image}
          preview={series.preview}
          variant="card"
        />
      }
      memberCount={series.memberCount}
      unit={m.label_unit_dishes()}
    />
  );
}
