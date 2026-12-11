import { projectTagFacet } from "../data/tag-facets";
import { readWebsiteView } from "@/features/resources/views";
import type { OmnidexIndexes } from "../data/indexes";
import { conceptValues, type NamedImages } from "../data/concept-images";
import type { CreatureItem, CreatureSeries } from "./model";

export type CreaturesData = {
  publicSlotIds?: readonly number[];
  categoryIcons?: NamedImages;
  habitIcons?: NamedImages;
  series: CreatureSeries[];
  items: CreatureItem[];
};

export function projectCreatures({
  catalog,
  listed,
  icons,
  base,
  tagIndex,
}: OmnidexIndexes): CreaturesData {
  return {
    categoryIcons: icons.tabs.get(1)?.byName,
    habitIcons: icons.habits.byName,
    items: listed
      .filter((item) => item.kind === "creature")
      .map((item) => ({
        ...base(item),
        classificationTags: projectTagFacet(tagIndex, item.tagIds, "动物"),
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
        size: item.size,
      })),
    series: catalog.collections
      .filter((group) => group.memberKind === "creature")
      .map((group) => ({ ...base(group), seriesName: group.name, creatureIds: group.memberIds })),
  };
}

export async function loadCreatures() {
  return readWebsiteView<ReturnType<typeof projectCreatures>>("lists/creatures");
}
