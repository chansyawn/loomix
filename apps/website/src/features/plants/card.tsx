import { cardSubtitle, displayValues } from "@/features/omnidex/display/display-values";
import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { PlantsTab } from "./data";
import { CollectionDisplayCard } from "@/features/omnidex/display/collection-display-card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { ResourceImage } from "@/features/resources/resource-image";

export function PlantsCard({
  item,
  showHarvest,
}: {
  showHarvest: boolean;
  item: PlantsTab<"items" | "stocks">["rows"][number];
}) {
  if ("classificationTags" in item) {
    const category = item.group?.label ?? item.classificationTags.at(-1)?.label;
    const harvest =
      showHarvest && item.harvestCount !== null
        ? m.harvest_times({ count: item.harvestCount })
        : null;
    return (
      <ItemDisplayCard
        item={item}
        subtitle={cardSubtitle(harvest, category, displayValues(item.originGalaxy))}
      />
    );
  }
  const category = stockCategoryLabel(item.stockCategory);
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
