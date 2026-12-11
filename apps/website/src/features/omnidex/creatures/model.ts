import type { ItemOf } from "@loomix/schema/catalog";
import type { CatalogEntrySummary, TaggedRecord } from "../data/entry";
import type { ConceptValue } from "../data/concept-images";

export type CreatureItem = TaggedRecord & {
  habitValues: { activeTimes: ConceptValue[]; activeWeather: ConceptValue[] };
  scientificName: string | null;
  region: string[] | null;
  habitat: string[] | null;
  activeSeasons: string[] | null;
  activeTimes: string[] | null;
  activeWeather: string[] | null;
  size: ItemOf<"creature">["size"];
};

export type CreatureSeries = CatalogEntrySummary & {
  seriesName: string | null;
  creatureIds: number[] | null;
};
