import type { Choice } from "@/features/omnidex/filters/filter-types";
import type { ItemOf } from "@loomix/schema/catalog";
import type { OmnidexEntrySummary, TaggedRecord } from "@/features/omnidex/data/entry";
import type { ConceptValue } from "@/features/omnidex/data/concept-images";

export type CreatureItem = TaggedRecord & {
  habitValues: { activeTimes: ConceptValue[]; activeWeather: ConceptValue[] };
  scientificName: string | null;
  region: Choice[] | null;
  habitat: Choice[] | null;
  activeSeasons: Choice[] | null;
  activeTimes: Choice[] | null;
  activeWeather: Choice[] | null;
  size: ItemOf<"creature">["size"];
};

export type CreatureSeries = OmnidexEntrySummary & {
  seriesName: string | null;
  creatureIds: number[] | null;
};
