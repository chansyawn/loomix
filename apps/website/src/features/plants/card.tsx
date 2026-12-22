import { displayValues } from "@/features/omnidex/display/display-values";
import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { PlantsTab } from "./data";
import { SeriesCard } from "@/features/omnidex/display/series-card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { rarityNames } from "@/features/omnidex/display/rarity";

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

export function PlantSeriesCard({
  series,
  images,
}: {
  series: PlantsTab<"series">["rows"][number];
  images?: readonly (string | null | undefined)[];
}) {
  const { memberCount, harvestCounts, flowerColors } = series;
  const count = memberCount === null ? null : m.variety_count({ count: memberCount });
  const detail = harvestCounts.length
    ? m.harvest_times({ count: harvestCounts.join(m.list_separator()) })
    : flowerColors.length
      ? m.flower_color_count({ count: flowerColors.length })
      : null;
  return <SeriesCard series={series} subtitle={[count, detail]} images={images} tone="blush" />;
}
