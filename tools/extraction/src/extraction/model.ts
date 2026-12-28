import type { Catalog } from "@loomix/schema/catalog";
import type { ClientIconRecords } from "./client-icons/model.ts";
import type { NeighborImageRecords } from "./neighbor-images/model.ts";
import type { Dataset } from "@loomix/schema/dataset";
import type { ImageRef } from "@loomix/schema/assets";
import type { FieldProvenance } from "./evidence/domain-schema.ts";
import type { ImageNeed, ImageObject } from "./images/model.ts";
import type { NeighborDatabase } from "./source/neighbors/schema.ts";
import type { EvidenceRecord } from "./types.ts";
import type { CollectionEvidence } from "./source/catalog/collection/evidence.ts";
import type { PlantExclusion } from "./source/catalog/plants/read.ts";
import type { NeighborEvidence } from "./source/neighbors/types.ts";
import type { CollectionObservations } from "./schema.ts";
import type { readSeasonRewards } from "./source/seasons/read.ts";
import type { readStarsea } from "./source/starsea/read.ts";
import type { RandomPoolRecords } from "./source/random-pools/model.ts";
import type { readVignettes } from "./source/vignettes/read.ts";
import type { FertilizerBlendObservation } from "./source/fertilizer-blend/read.ts";
import type { DyeingObservation } from "./source/hair-dyeing/read.ts";
import type { AcquisitionHints } from "./source/catalog/acquisition-hints.ts";
import type { readPurchaseOffers } from "./source/catalog/purchases/read.ts";
import type { readSellPrices } from "./source/catalog/sell-prices/read.ts";

export interface ImageUse {
  use: string;
}
export type WithImageUses<T> = T extends ImageRef
  ? ImageUse
  : T extends object
    ? { [Key in keyof T]: WithImageUses<T[Key]> }
    : T;
type WithoutAcquisitionHints<T> = T extends object ? Omit<T, "acquisitionHints"> : T;
export type ObservedItem = WithImageUses<WithoutAcquisitionHints<Catalog["items"][number]>>;
export type ObservedItemOf<Kind extends ObservedItem["kind"]> = Extract<
  ObservedItem,
  { kind: Kind }
>;
export type CatalogObservation = WithImageUses<
  Omit<Catalog, "collections" | "items" | "categoryRewards" | "rewardDisplays"> & {
    collections: Omit<
      Catalog["collections"][number],
      "flowerBreeding" | "acquisitionHints" | "completionRewards"
    >[];
  }
> & { items: ObservedItem[] };

export interface SourceProof extends Omit<FieldProvenance, "entity" | "fieldPath"> {
  owner: "item" | "collection" | "inspoBox" | "tag";
  id: number;
  field: string;
}

export interface ClientReadRecords {
  introductions: ReturnType<
    typeof import("./source/life-guide/introductions.ts").readIntroductions
  >;
  lifeGuide: ReturnType<typeof import("./source/life-guide/read.ts").readLifeGuide>;
  randomPools: RandomPoolRecords;
  construction: { data: WithImageUses<Dataset["construction"]>; proofs: FieldProvenance[] };
  clientIcons: ClientIconRecords;
  neighborImages: NeighborImageRecords;
  vignettes: ReturnType<typeof readVignettes>;
  hairDyeing: DyeingObservation;
  fertilizerBlend: FertilizerBlendObservation;
  context: Dataset["context"];
  source: Dataset["source"];
  gameplayTags: Dataset["gameplayTags"];
  catalog: CatalogObservation;
  ingredientItemIds: number[];
  neighbors: NeighborDatabase;
  starsea: ReturnType<typeof readStarsea>;
  rewards: ReturnType<typeof readSeasonRewards>;
  additionalImages: { category: string; neighborId: number; use: string }[];
  imageNeeds: ImageNeed[];
  imageObjects: ImageObject[];
  proofs: SourceProof[];
  purchaseProofs: FieldProvenance[];
  sellProofs: FieldProvenance[];
  activityProofs: FieldProvenance[];
  recordProofs: EvidenceRecord[];
  detailProofs: CollectionEvidence[];
  plantProofs: CollectionEvidence[];
  neighborProofs: NeighborEvidence[];
  diagnostics: {
    appearanceUnlockDiagnostics: ReturnType<
      typeof import("./source/catalog/appearance-unlock-cards.ts").readAppearanceUnlockCards
    >["diagnostics"];
    purchases: ReturnType<typeof readPurchaseOffers>["diagnostics"];
    selling: ReturnType<typeof readSellPrices>["diagnostics"];
    collection: CollectionObservations;
    admissions: import("./source/catalog/admissions.ts").RecordEvidence[];
    exclusions: PlantExclusion[];
    investigation: {
      appearances: import("./source/catalog/admissions.ts").AppearanceInvestigation[];
      plants: unknown;
      details: unknown;
      acquisitionHints: AcquisitionHints;
    };
    outsideMembers: unknown;
    cooking: unknown;
    cookingItemExclusions: ReturnType<
      typeof import("./source/catalog/cooking-items.ts").readCookingItems
    >["exclusions"];
    crafting: unknown;
    neighbors: unknown;
  };
}
