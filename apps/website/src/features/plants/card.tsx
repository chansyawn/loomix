import { cardSubtitle, displayValues } from "@/features/omnidex/display/display-values";
import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { PlantsTab } from "./data";
import type { Sort } from "./search";
import { SeriesCard } from "@/features/omnidex/display/series-card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { ItemWithCornerSticker } from "@/features/omnidex/display/item-with-corner-sticker";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { areaLoadSubtitle } from "@/features/omnidex/display/area-load";

export function harvestSubtitle(count: number | null, sort: Sort) {
  if (count !== null) return m.harvest_times({ count });
  return sort.startsWith("harvestCount-") ? m.missing() : null;
}

export function PlantsCard({
  item,
  sort,
}: {
  sort: Sort;
  item: PlantsTab<"items" | "stocks">["rows"][number];
}) {
  const load = areaLoadSubtitle(item.areaLoad, sort);
  if ("classificationTags" in item) {
    const category = item.group?.label ?? item.classificationTags.at(-1)?.label;
    const origin = sort.startsWith("harvestCount-") ? null : displayValues(item.originGalaxy);
    const detail = origin ?? harvestSubtitle(item.harvestCount, sort);
    const rarity = item.rarity === null ? null : rarityNames[item.rarity]();
    return (
      <ItemDisplayCard
        item={item}
        subtitle={cardSubtitle([category, load ?? detail], "second") ?? rarity}
      />
    );
  }
  const category = stockCategoryLabel(item.stockCategory);
  return (
    <ItemWithCornerSticker
      layout="list"
      sticker={item.harvest}
      label={item.harvest && m.plant_yield({ category, name: item.harvest.name })}
    >
      <ItemDisplayCard item={item} subtitle={cardSubtitle([category, load], "second")} />
    </ItemWithCornerSticker>
  );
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
