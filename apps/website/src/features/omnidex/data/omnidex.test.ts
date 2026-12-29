import { expect, test } from "vite-plus/test";
import { projectDishesView } from "@/features/dishes/data";
import { queryDishes } from "@/features/dishes/query";
import { emptyQuery } from "@/features/dishes/search";
import { createRewardProjector } from "@/features/entry-relations/reward-data";
import { omnidexSearchSchema } from "../browse/search";
import { projectCollectionRewards } from "../rewards/data";
import { queryRewards } from "../rewards/query";
import { createOmnidexIndex } from "./omnidex";
import { addFixtureRecords, imageIndexFixture, catalogFixture } from "./fixture";
import {
  plantItemFixture,
  plantSeedFixture,
  plantSeriesFixture,
  plantsDataFixture,
} from "@/features/plants/fixture";
import { omnidexDetailFixture } from "./fixture";
import { entryOverview } from "../entry-detail/entry-overview";
import { omnidexEntryLocation, relatedItemLocation } from "../entry-location";
import { omnidexEntryDetail } from "../entry-detail/model";
import { omnidexCardDetails } from "../entry-detail/card-data";

function recipeCardCatalog() {
  const { catalog, gameplayTags } = catalogFixture();
  const dish = {
    kind: "dish",
    image: { assetId: "dish.webp", variant: "icon" },
    cookingRecipe: {
      slots: [],
      cookware: null,
      difficultyId: null,
      cookwareId: null,
      difficulty: null,
      tastes: null,
      unlockCondition: null,
      chanceSource: null,
    },
  };
  const card = {
    kind: "cookingRecipeItem",
    front: { background: { assetId: "recipe.webp", variant: "card-background" } },
  };
  addFixtureRecords(
    catalog,
    gameplayTags,
    { ...dish, id: 2010065, name: "菌菇汤" },
    { ...dish, id: 2010056, name: "竹香苹果冰" },
    {
      ...card,
      id: 2110065,
      name: "菜谱：菌菇汤",
      dishId: 2010065,
      image: { assetId: "card.webp", variant: "icon" },
    },
    { ...card, id: 2110056, name: "秘方：竹香苹果冰", dishId: 2010056 },
  );
  return { catalog, gameplayTags };
}

test("菜谱与秘方从关联入口进入产物的菜谱卡章节，缺图时使用成品前景", () => {
  const { catalog, gameplayTags } = recipeCardCatalog();
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  expect(data.index.rows.map(({ id }) => id)).toEqual([2010056, 2010065]);
  expect(
    data.view.dishes.items.map(({ recipeItems }) => recipeItems.map(({ face }) => face.foreground)),
  ).toEqual([["card.webp"], ["dish.webp"]]);
  for (const { id, recipeItems } of data.view.dishes.items) {
    const [recipe] = recipeItems;
    const target = {
      to: "/omnidex/$id",
      params: { id: String(id) },
      search: {},
      hash: "cooking-recipe-cards",
    };
    expect(recipe.face.background?.file).toBe("recipe.webp");
    expect(relatedItemLocation(data.view.ingredientItemsById.get(recipe.id)!)).toEqual(target);
    expect(data.view.ingredientItemsById.get(recipe.id)?.browsable).toBe(false);
    expect(omnidexEntryLocation({ id })).not.toHaveProperty("hash");
    expect(() => omnidexEntryDetail(data, recipe.id)).toThrow();
  }
});

test("用秘方全名可找到菜肴列表、系列与同系列中的同一成员", () => {
  const { catalog, gameplayTags } = recipeCardCatalog();
  addFixtureRecords(catalog, gameplayTags, {
    memberKind: "dish",
    id: 3,
    name: "料理系列",
    memberIds: [2010056, 2010065],
  });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const tab = projectDishesView({ ...data.view.dishes, ingredients: data.ingredients }, "items");
  const q = "秘方：竹香苹果冰";
  expect(queryDishes(tab, { ...emptyQuery(), q }).rows).toMatchObject([{ id: 2010056 }]);
  const member = { id: 2010056, aliases: [q] };
  expect(omnidexEntryDetail(data, 3).detail).toMatchObject({ items: [member, { id: 2010065 }] });
  expect(omnidexEntryDetail(data, 2010065).memberRelations.groups[0].items).toMatchObject([member]);
});

test("集齐奖励按创想卡和秘方全名搜索时只列出对应的成品成员", () => {
  const { catalog, gameplayTags } = recipeCardCatalog();
  const completionRewards = [{ itemId: 2010065, quantity: 1 }];
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 1, kind: "furniture", name: "木椅" },
    {
      id: 2,
      kind: "inspoCard",
      name: "创想卡：木椅",
      inspoBoxId: null,
      front: { background: null },
      craftingRecipe: { productItemId: 1, craftingMaterials: null },
    },
    { id: 3, name: "木制套组", memberKind: "furniture", memberIds: [1], completionRewards },
    { id: 4, name: "料理系列", memberKind: "dish", memberIds: [2010056], completionRewards },
  );
  const index = createOmnidexIndex(catalog, imageIndexFixture(catalog), gameplayTags);
  const rewards = projectCollectionRewards(catalog, createRewardProjector(index, new Map()));
  for (const [q, collection, member] of [
    ["创想卡：木椅", 3, 1],
    ["秘方：竹香苹果冰", 4, 2010056],
  ] as const) {
    const search = omnidexSearchSchema.parse({ view: "rewards", q });
    expect(queryRewards(rewards, search).collections).toMatchObject([
      { id: collection, matchingMembers: [{ id: member }] },
    ]);
  }
});

test("花色按 ID 去重并链接，保留独立的通用颜色", () => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 10, kind: "plant", name: "黄花", flowerColors: ["黄"], colors: ["黄"] },
    { id: 11, kind: "plant", name: "双色花", flowerColors: ["紫", "黄"], colors: ["黄", "绿"] },
    { id: 12, kind: "furniture", name: "黄椅", colors: ["黄"] },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const yellowId = gameplayTags.tags.find((tag) => tag.internalName === "黄")!.id;
  const yellow = { id: yellowId, name: "黄", filterable: true };
  const groups = (id: number) => entryOverview(data, data.index.byId.get(id)!).tagGroups;
  expect(groups(10)).toEqual([{ label: "花色", tags: [yellow] }]);
  expect(groups(11)).toMatchObject([
    {
      label: "花色",
      tags: [
        {
          id: gameplayTags.tags.find((tag) => tag.internalName === "紫")!.id,
          name: "紫",
          filterable: true,
        },
        yellow,
      ],
    },
    { label: "颜色", tags: [{ name: "绿" }] },
  ]);
  expect(groups(12)).toEqual([{ label: "颜色", tags: [yellow] }]);
});

test("同一家具的卡片各自关联卡集提示和来源树木", () => {
  const { catalog, gameplayTags } = catalogFixture();
  const card = {
    kind: "inspoCard",
    craftingRecipe: { productItemId: 1, craftingMaterials: null },
    front: { background: { assetId: "card.webp", variant: "card-background" } },
  };
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 1, kind: "furniture", name: "椅子" },
    {
      ...card,
      id: 2,
      name: "椅子卡甲",
      description: "绘有木椅的创想卡。\n用于学习制作木椅。",
      inspoBoxId: 10,
      acquisitionHints: [{ sourceId: 130, label: "伐木" }],
    },
    { ...card, id: 3, name: "椅子卡乙", inspoBoxId: null },
    { id: 4, kind: "plant", name: "银杏树" },
  );
  catalog.gathering.push({
    id: "felling:4",
    activity: "felling",
    itemId: 4,
    gatherCount: 3,
    rewards: [{ itemId: 2, quantity: 1, weight: 18 }],
  });
  catalog.inspoBoxes.push({ id: 10, name: "椅子卡集", acquisitionHint: "星屿商店", image: null });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const model = omnidexEntryDetail(data, 1);
  expect(model).toMatchObject({
    detail: {
      record: {
        inspoCards: [
          {
            id: 2,
            description: "绘有木椅的创想卡。\n用于学习制作木椅。",
            acquisitionHints: [{ sourceId: 130, label: "伐木" }],
            inspoBoxName: "椅子卡集",
            inspoBoxHint: "星屿商店",
          },
          { id: 3, description: null, inspoBoxName: null, inspoBoxHint: null },
        ],
      },
    },
  });
  const { cardDetails } = omnidexCardDetails(data, model);
  expect(cardDetails[2]?.gatheringSources).toMatchObject([
    { activity: "felling", id: 4, name: "银杏树", probability: 1 },
  ]);
  expect(cardDetails[3]?.gatheringSources).toBeUndefined();
  expect(cardDetails[2]).not.toHaveProperty("trees");
});

test("共享目录为植物、种子和系列保留独立详情及公共字段", () => {
  const { catalog, gameplayTags } = catalogFixture({
    plants: plantsDataFixture({
      items: [plantItemFixture({ id: 1, name: "作物", plantType: "crop" })],
      series: [plantSeriesFixture({ id: 10, name: "作物系列", plantIds: [1] })],
      seeds: [
        plantSeedFixture({
          id: 20,
          name: "作物种子",
          plantIds: [1],
          growth: {
            kind: "crop",
            initialStageIds: [21],
            regrowthStageIds: [],
            matureStages: [{ stageId: 21, tag: null, rank: null }],
            witheredStageId: null,
            harvestCount: 1,
            stages: [
              { stageItemId: 21, rarity: null, name: "成熟", image: null, relatedPlantId: 1 },
            ],
          },
        }),
      ],
    }),
  });
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  expect(data.index.rows).toHaveLength(4);
  expect(data.index.byId.get(10)?.record).toMatchObject({ memberKind: "plant", memberIds: [1] });
  expect(omnidexEntryDetail(data, 10)).toMatchObject({
    category: "plants",
    detail: { kind: "series", record: { id: 10 } },
  });
  for (const [id, kind] of [
    [1, "item"],
    [20, "seed"],
    [21, "growthStage"],
    [10, "series"],
  ] as const) {
    const row = data.index.byId.get(id)!;
    expect(omnidexEntryLocation(row)).toEqual({
      to: "/omnidex/$id",
      params: { id: String(id) },
      search: {},
    });
    expect(omnidexEntryDetail(data, id)).toMatchObject({
      category: "plants",
      detail: { kind, record: { id } },
    });
  }
  expect(entryOverview(data, data.index.byId.get(1)!).memberships).toMatchObject([{ id: 10 }]);
  expect(entryOverview(data, data.index.byId.get(20)!).memberships).toEqual([]);
});

test("同款服饰进入概览，玩家套装的其他成员进入独立章节", () => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      id: 40,
      name: "露草斗笠",
      kind: "neighborOutfit",
      category: "帽子",
      neighborId: 1010,
      playerItemId: 41,
      bodyTypes: ["medium", "big"],
    },
    { id: 41, name: "露草斗笠", kind: "clothing", category: "帽子" },
    { id: 42, name: "露草上衣", kind: "clothing" },
    { id: 43, name: "露草耕种", memberKind: "clothing", memberIds: [41, 42] },
    { id: 44, name: "露草外观", kind: "appearance" },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  expect(omnidexEntryDetail(data, 40)).toMatchObject({
    category: "clothing",
    detail: {
      kind: "neighborOutfit",
      record: { id: 40 },
      slotName: "帽子",
      modelSizes: "中型、大型",
    },
    memberRelations: {
      counterparts: [{ id: 41, name: "露草斗笠" }],
      groups: [{ title: "玩家款所属套装 · 露草耕种", items: [{ id: 42 }] }],
    },
  });
  expect(entryOverview(data, data.index.byId.get(40)!).memberships).toMatchObject([
    { id: 43, playerSet: true },
  ]);
  expect(omnidexEntryDetail(data, 41)).toMatchObject({
    category: "clothing",
    detail: {
      kind: "item",
      record: { id: 41 },
    },
    memberRelations: {
      counterparts: [{ id: 40, name: "露草斗笠", image: null }],
      groups: [{ title: "同套装 · 露草耕种", items: [{ id: 42 }] }],
    },
  });
  expect(omnidexEntryDetail(data, 43).detail).toMatchObject({ items: [{ id: 41 }, { id: 42 }] });
  expect(omnidexEntryDetail(data, 44).memberRelations.groups).toEqual([]);
});

test("多件友邻款与同一玩家款逐一互切", () => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 40, name: "友邻帽子甲", kind: "neighborOutfit", playerItemId: 42 },
    { id: 41, name: "友邻帽子乙", kind: "neighborOutfit", playerItemId: 42 },
    { id: 42, name: "玩家帽子", kind: "clothing" },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  for (const id of [40, 41]) {
    expect(omnidexEntryDetail(data, id).memberRelations.counterparts).toMatchObject([{ id: 42 }]);
  }
  expect(omnidexEntryDetail(data, 42).memberRelations.counterparts).toMatchObject([
    { id: 40 },
    { id: 41 },
  ]);
});

test("友邻款的对应玩家物品为空、缺失或仅供引用时不生成链接", () => {
  const { catalog, gameplayTags } = catalogFixture();
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 40, name: "无对应款", kind: "neighborOutfit", neighborId: 1010 },
    { id: 41, name: "目标缺失", kind: "neighborOutfit", playerItemId: 43 },
    { id: 42, name: "目标仅供引用", kind: "neighborOutfit", playerItemId: 44 },
    { id: 44, name: "仅供引用的玩家款", kind: "reference" },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  for (const id of [40, 41, 42]) {
    expect(omnidexEntryDetail(data, id).memberRelations.counterparts).toEqual([]);
  }
});
