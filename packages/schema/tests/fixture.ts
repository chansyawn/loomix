import { emptyDataset } from "../src/dataset/index.ts";
import type { Dataset } from "../src/dataset/index.ts";
import type { Collection, ItemOf } from "../src/catalog/index.ts";
import type { Neighbor } from "../src/neighbors/index.ts";
import type { Vignette } from "../src/vignettes/index.ts";
import { DATASET_FORMAT_VERSION } from "../src/common/identity.ts";

export const context = {
  formatVersion: DATASET_FORMAT_VERSION,
  datasetId: "a".repeat(64),
  locale: "zh-CN",
} as const;
export const source = {
  gameVersion: "test",
  dataRevision: 1,
  resourceRevision: 1,
  manifestId: "1",
};

export const datasetFixture = (): Dataset => emptyDataset(context, source);

export const vignette = (id = 1002): Vignette => ({
  id,
  name: "微风花丛地",
  illustration: { assetId: "flowerbed", variant: "illustration" },
  stars: 2,
  footprint: { width: 6, height: 6 },
  site: "land",
  requirements: [
    {
      target: { itemId: 2 },
      support: null,
      quantity: { configured: 6, displayed: 6 },
      area: null,
      examples: [],
    },
  ],
  placementRules: [],
  creatureItemId: null,
  neighborId: null,
});

const listed = {
  name: "物品",
  description: null,
  image: null,
  rarity: null,
  tagIds: [] as number[],
  acquisitionHints: null,
};

export const material = (id: number): ItemOf<"material"> => ({ ...listed, id, kind: "material" });
export const reference = (id: number) =>
  ({
    id,
    kind: "reference" as const,
    name: "引用",
    description: null,
    image: null,
  }) satisfies ItemOf<"reference">;
export const plant = (id: number): ItemOf<"plant"> => ({
  ...listed,
  id,
  kind: "plant",
  flowerColorTagIds: null,
  drops: null,
});
export const dish = (id: number): ItemOf<"dish"> => ({
  ...listed,
  id,
  kind: "dish",
  areaLoad: null,
  strength: null,
  effects: null,
  cookingRecipe: null,
});
export const seed = (id: number, growth: ItemOf<"seed">["growth"]): ItemOf<"seed"> => ({
  ...listed,
  id,
  kind: "seed",
  areaLoad: null,
  growth,
});

const noGift = { itemIds: [], tagIds: [] };
export const neighbor = (id: number): Neighbor => ({
  id,
  name: "蛮蛮",
  bodyType: null,
  profile: { englishName: null, nickname: null, birthday: null },
  images: { favour: null, role: null },
  stars: [],
  abilities: [],
  upgrades: [],
  house: null,
  stories: [],
  keepsakes: [],
  exclusiveRewards: null,
  gifts: { love: noGift, favor: noGift, dislike: noGift },
});

export const collection = (
  id: number,
  memberKind: Collection["memberKind"],
  memberIds: number[] | null,
): Collection => {
  const { kind: _kind, tagIds: _tagIds, acquisitionHints: _hints, ...base } = material(id);
  return {
    ...base,
    memberKind,
    memberIds,
    completionRewards: [],
    flowerBreeding: null,
    ...(memberKind === "furniture" || memberKind === "clothing" ? { acquisitionHints: null } : {}),
  };
};
