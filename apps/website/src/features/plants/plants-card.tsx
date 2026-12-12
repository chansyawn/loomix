import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { PlantsTab } from "./data";
import { CollectionDisplayCard } from "@/features/omnidex/collection-display-card";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { ResourceImage } from "@/features/resources/resource-image";

export function PlantsCard({ item }: { item: PlantsTab<"items" | "stocks">["rows"][number] }) {
  const category = "stockCategory" in item ? stockCategoryLabel(item.stockCategory) : null;
  const subtitle =
    category && "harvest" in item && item.harvest
      ? m.plant_yield({ category, name: item.harvest.name })
      : category;
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}

export function PlantSeriesCard({ series }: { series: PlantsTab<"series">["rows"][number] }) {
  return (
    <CollectionDisplayCard
      collection={series}
      cover={
        <ResourceImage
          image={series.image}
          alt=""
          variant="thumbnail"
          className="aspect-auto size-full"
        />
      }
      memberCount={series.memberCount}
      unit={m.label_unit_plants()}
    />
  );
}
