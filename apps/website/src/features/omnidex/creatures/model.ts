import type { Choice } from "../filter-types";
import type { ItemOf } from "@loomix/schema/catalog";
import type { CatalogEntrySummary, TaggedRecord } from "../data/entry";
import type { ConceptValue } from "../data/concept-images";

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

export type CreatureSeries = CatalogEntrySummary & {
  seriesName: string | null;
  creatureIds: number[] | null;
};
