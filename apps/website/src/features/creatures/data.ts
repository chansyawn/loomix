import { projectTagFacet } from "@/features/omnidex/data/tag-facets";
import { readWebsiteView } from "@/features/resources/views";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { conceptValues, type NamedImages } from "@/features/omnidex/data/concept-images";
import type { CreatureItem, CreatureSeries } from "./model";

export type CreaturesData = {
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
  const habitIcons = new Map(
    Object.entries({
      Codex_Time_All: 1,
      Codex_Time_Day: 2,
      Codex_Time_Night: 3,
      WeatherMode_Rain: 5,
      WeatherMode_Sunny: 6,
    }).map(([key, id]) => [key, icons.habits.byId.get(id) ?? null]),
  );
  return {
    habitIcons,
    items: listed
      .filter((item) => item.kind === "creature")
      .map((item) => ({
        ...base(item),
        classificationTags: projectTagFacet(tagIndex, item.tagIds, "动物"),
        habitValues: {
          activeTimes: conceptValues(item.activeTimes, habitIcons),
          activeWeather: conceptValues(item.activeWeather, habitIcons),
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
  return readWebsiteView<ReturnType<typeof projectCreatures>>("creatures/index");
}
