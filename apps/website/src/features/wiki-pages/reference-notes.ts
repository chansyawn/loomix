import { flowerBreedingReferences } from "@loomix/schema/catalog";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

export type ReferenceNote = {
  description: string;
  sources?: readonly { name: string; url: string }[];
};

// 同一依据在不同入口共用一份说明。展示时才读取语言和格式化数量。
export const referenceNotes = {
  flowerBreeding: (): ReferenceNote => ({
    description: m.breeding_source_hint(),
    sources: flowerBreedingReferences,
  }),
  isletFlowers: (): ReferenceNote => ({ description: m.starsea_flower_hint() }),
  creatureSpawns: (): ReferenceNote => ({ description: m.starsea_spawn_hint() }),
  mining: (): ReferenceNote => ({ description: m.handbook_mineral_chance_hint() }),
  felling: (count: number): ReferenceNote => ({
    description: m.handbook_card_chance_hint({ count: count.toLocaleString(getLocale()) }),
  }),
};
