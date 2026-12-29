import { emptyConceptIcons } from "@loomix/schema/assets";
import { addFixtureRecords } from "@/features/omnidex/data/fixture";
import { parseNeighbors } from "@loomix/schema/neighbors";
import type { Neighbor } from "@loomix/schema/neighbors";
import type { ImageIndex } from "@loomix/schema/assets";
import type { Catalog } from "@loomix/schema/catalog";
import type { GameplayTags } from "@loomix/schema/gameplay-tags";

function asset(assetId: string, variant: "icon" | "illustration", hash: string) {
  return {
    assetId,
    variant,
    file: `assets/${hash}.webp`,
    sha256: hash,
    bytes: 1,
    width: 100,
    height: 100,
  };
}

const illustration = (assetId: string) => ({ assetId, variant: "illustration" as const });
const noGift = { itemIds: [], tagIds: [] };
const profiles: Neighbor["profile"][] = [
  { englishName: "Manna", nickname: "阿蛮", birthday: { month: 2, day: 22 } },
  { englishName: "Mianduo", nickname: "咪朵", birthday: { month: 7, day: 5 } },
];

export function neighborFixture() {
  const neighbors = ["蛮蛮", "绵朵莉", "云果", "纳蕾娜"].map((name, index): Neighbor => ({
    id: index + 1,
    name,
    keepsakes: [],
    exclusiveRewards: null,
    bodyType: "medium",
    profile: profiles[index] ?? { englishName: null, nickname: null, birthday: null },
    images: {
      favour: index === 0 || index === 2 ? illustration("favour") : null,
      role: index < 2 ? illustration("role") : null,
    },
    stars: [
      {
        name: `${name}的星球`,
        galaxyIndex: index < 2 ? 1 : 4,
        galaxy: index < 2 ? "禾夏" : "帕沙",
        image: illustration("star"),
      },
    ],
    abilities:
      index === 0
        ? [
            {
              unlockLevel: 6,
              name: "切磋",
              description: "可以和蛮蛮切磋",
              additionalRequirement: null,
            },
          ]
        : [],
    upgrades:
      index === 0
        ? [
            {
              targetLevel: 7,
              memoTitle: "《约定》",
              routes: [{ route: "default", kind: "completeMemo" }],
            },
            {
              targetLevel: 3,
              memoTitle: "《寻物》",
              routes: [
                { route: "islet", kind: "completeTask", taskId: 91 },
                { route: "homePlanet", kind: "completeTask", taskId: 27 },
              ],
            },
            {
              targetLevel: 2,
              memoTitle: null,
              routes: [{ route: "default", kind: "secondEncounter" }],
            },
          ]
        : [],
    house:
      index === 0
        ? {
            stages: [
              {
                id: 1011,
                level: 1,
                name: "蛮蛮的草顶小棚",
                upgrade: null,
                description: null,
                image: illustration("houseStage"),
              },
              {
                id: 1012,
                level: 2,
                name: "蛮蛮的小屋",
                upgrade: {
                  blueprint: { itemId: 29011, quantity: 1 },
                  materials: [{ itemId: 1201, quantity: 8 }],
                },
                description: "小屋说明",
                image: illustration("houseStage"),
              },
            ],
          }
        : null,
    stories:
      index === 0
        ? [2, 1].map((chapter) => ({
            chapter,
            unlockLevel: chapter * 2,
            readingReward: { itemId: 200002, quantity: chapter * 100 },
            title: chapter === 1 ? "启程" : "归来",
            paragraphs: [
              {
                layout: chapter === 1 ? "image-left" : "image",
                text: chapter === 1 ? "<i>第一行\n<b>第二行</b></i>" : null,
                image: illustration("story"),
              } as const,
            ],
          }))
        : [],
    gifts:
      index === 0
        ? {
            love: { itemIds: [106], tagIds: [] },
            favor: { itemIds: [], tagIds: [1, 2] },
            dislike: { itemIds: [107], tagIds: [] },
          }
        : index === 2
          ? { love: { itemIds: [107, 1201], tagIds: [] }, favor: noGift, dislike: noGift }
          : { love: noGift, favor: noGift, dislike: noGift },
  }));
  const database = parseNeighbors({
    rewardEvents: [],
    commonUnlocks: [
      {
        unlockLevel: 6,
        unlocksExclusiveTitles: false,
        name: "米友家装",
        description: "帮助友邻装修",
      },
      { unlockLevel: 1, unlocksExclusiveTitles: false, name: "交换联络方式", description: null },
    ],
    neighbors,
  });
  const mapping: ImageIndex = {
    conceptIcons: emptyConceptIcons(),
    images: [
      asset("star", "illustration", "a".repeat(64)),
      asset("story", "illustration", "a".repeat(64)),
      asset("favour", "illustration", "b".repeat(64)),
      asset("role", "illustration", "c".repeat(64)),
      asset("houseStage", "illustration", "4".repeat(64)),
      asset("houseBlueprint", "illustration", "6".repeat(64)),
      asset("item", "icon", "5".repeat(64)),
    ],
  };
  const catalog: Catalog = {
    items: [],
    collections: [],
    inspoBoxes: [],
    rewardDisplays: [],
    categoryRewards: [],
    hangoutGames: [],
    gathering: [],
    shops: [],
    purchaseOffers: [],
    sellPrices: [],
    cookingMastery: [],
  };
  const gameplayTags: GameplayTags = {
    tags: [
      { id: 1, displayName: "树生水果", internalName: "水果", parentId: null },
      { id: 2, displayName: null, internalName: "含水果", parentId: null },
    ],
  };
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "reference", id: 106, name: "星空卡片" },
    { kind: "reference", id: 107, name: "海岛卡片" },
    {
      kind: "neighborHouseBlueprint",
      id: 29011,
      name: "桃穗侠舍小屋图纸",
      image: illustration("houseBlueprint"),
    },
    { kind: "material", id: 200002, name: "碎钱", image: { assetId: "item", variant: "icon" } },
    {
      kind: "material",
      id: 1201,
      name: "星星石",
      image: { assetId: "item", variant: "icon" },
      rarity: 1,
    },
  );
  return { database, mapping, catalog, gameplayTags };
}
