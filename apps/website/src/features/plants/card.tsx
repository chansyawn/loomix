import { displayValues } from "@/features/omnidex/display/display-values";
import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { PlantsTab } from "./data";
import { CollectionDisplayCard } from "@/features/omnidex/display/collection-display-card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { rarityNames } from "@/features/omnidex/display/rarity";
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
      item.harvestCount === null ? null : m.harvest_times({ count: item.harvestCount });
    const origin = displayValues(item.originGalaxy);
    const detail = showHarvest ? (harvest ?? origin) : (origin ?? harvest);
    const rarity = item.rarity === null ? null : rarityNames[item.rarity]();
    return (
      <ItemDisplayCard
        item={item}
        subtitlePrefix={detail ? category : null}
        subtitle={detail ?? category ?? rarity}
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
          variant="card"
          className="aspect-auto size-full"
        />
      }
      memberCount={series.memberCount}
    />
  );
}
