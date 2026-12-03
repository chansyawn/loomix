import type { CatalogEntrySummary, CategorizedRecord } from "../data/entry.ts";
import type { ConceptValue } from "../data/concept-images.ts";

export type CreatureItem = CategorizedRecord & {
  habitValues: { activeTimes: ConceptValue[]; activeWeather: ConceptValue[] };
  scientificName: string | null;
  region: string[] | null;
  habitat: string[] | null;
  activeSeasons: string[] | null;
  activeTimes: string[] | null;
  activeWeather: string[] | null;
  sizeRange: string | null;
};

export type CreatureSeries = CatalogEntrySummary & {
  seriesName: string | null;
  creatureIds: number[] | null;
};
