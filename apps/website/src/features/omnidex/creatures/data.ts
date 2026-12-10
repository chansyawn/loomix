import { readWebsiteView, websiteViews } from "@/features/resources/views";
import { loadOmnidexIndexes } from "../data/load";
import type { OmnidexIndexes } from "../data/indexes";
import type { ItemOf } from "@loomix/schema/catalog";
import { conceptValues, type NamedImages } from "../data/concept-images";
import type { CreatureItem, CreatureSeries } from "./model";

export type CreaturesData = {
  categoryIcons?: NamedImages;
  habitIcons?: NamedImages;
  series: CreatureSeries[];
  items: CreatureItem[];
};

const sizeRange = (size: ItemOf<"creature">["size"]): string | null =>
  size ? `${size.min}–${size.max}${size.unit}` : null;

export function projectCreatures({ catalog, listed, icons, base }: OmnidexIndexes): CreaturesData {
  return {
    categoryIcons: icons.tabs.get(1)?.byName,
    habitIcons: icons.habits.byName,
    items: listed
      .filter((item) => item.kind === "creature")
      .map((item) => ({
        ...base(item),
        category: item.category,
        habitValues: {
          activeTimes: conceptValues(item.activeTimes, icons.habits.byName),
          activeWeather: conceptValues(item.activeWeather, icons.habits.byName),
        },
        scientificName: item.scientificName,
        region: item.region,
        habitat: item.habitat,
        activeSeasons: item.activeSeasons,
        activeTimes: item.activeTimes,
        activeWeather: item.activeWeather,
        sizeRange: sizeRange(item.size),
      })),
    series: catalog.collections
      .filter((group) => group.memberKind === "creature")
      .map((group) => ({ ...base(group), seriesName: group.name, creatureIds: group.memberIds })),
  };
}

export async function loadCreatures() {
  if (websiteViews) return readWebsiteView<ReturnType<typeof projectCreatures>>("lists/creatures");
  return projectCreatures(await loadOmnidexIndexes());
}
