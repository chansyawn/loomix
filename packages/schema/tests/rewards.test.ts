import { expect, test } from "vite-plus/test";
import { assertDatasetLocale, parseDataset, validateDataset } from "../src/dataset/index.ts";
import { datasetFixture, neighbor, material, collection, reference } from "./fixture.ts";

test("只有已存在同档普通礼的季卡奖励允许零首次消耗", () => {
  const dataset = datasetFixture();
  const person = neighbor(1);
  dataset.neighbors.neighbors.push(person);
  dataset.catalog.items.push({ ...material(6), kind: "utilityItem" }, material(7));
  const base = {
    id: 1,
    rank: 1,
    requiresPass: false,
    cost: { itemId: 6, quantity: 1 },
    reward: { itemId: 7, quantity: 1 },
    repeatCost: null,
  };
  const pass = {
    ...base,
    id: 2,
    requiresPass: true,
    cost: { itemId: 6, quantity: 0 },
    repeatCost: { itemId: 6, quantity: 5 },
  };
  person.keepsakes.push(base, pass);
  expect(parseDataset(dataset).neighbors.neighbors[0]?.keepsakes[1]).toEqual(pass);
  pass.rank = 2;
  expect(validateDataset(dataset).map((issue) => issue.message)).toContain(
    "A pass bonus requires a matching base tier",
  );
  pass.rank = 1;
  base.cost.quantity = 0;
  expect(() => parseDataset(dataset)).toThrow();
});

test("展示型奖励可供多个集合和分类引用，拒绝仅供引用物品和重复身份", () => {
  const dataset = datasetFixture();
  const { catalog } = dataset;
  const reward = { itemId: 3, quantity: 1 };
  catalog.rewardDisplays.push({
    id: 3,
    name: "称号",
    kind: "title",
    description: null,
    image: null,
  });
  catalog.items.push(reference(4));
  catalog.collections.push({ ...collection(1, "creature", null), completionRewards: [reward] });
  catalog.categoryRewards.push({ id: 2, category: "aquatic", threshold: 5, rewards: [reward] });
  expect(() => parseDataset(dataset)).not.toThrow();
  reward.itemId = 4;
  expect(() => parseDataset(dataset)).toThrow();
  reward.itemId = 3;
  catalog.items.push(material(3));
  expect(() => parseDataset(dataset)).toThrow();
});

test("果实的友邻来源须有同一件果实的纪念礼，奇遇来源须有奇季兑换记录", () => {
  const dataset = datasetFixture();
  const person = neighbor(2);
  dataset.neighbors.neighbors.push(person);
  dataset.catalog.items.push(
    { ...material(6), kind: "utilityItem" },
    {
      ...material(7),
      kind: "lucaFruit",
      position: "sky",
      positionName: "天空",
      source: "neighbor",
      sourceHint: "友邻赠礼",
      neighborId: 2,
      preview: null,
    },
  );
  expect(validateDataset(dataset).map((issue) => issue.message)).toContain(
    "Fruit source contradicts neighbor keepsakes",
  );
  person.keepsakes.push({
    id: 1,
    rank: 1,
    requiresPass: false,
    cost: { itemId: 6, quantity: 1 },
    reward: { itemId: 7, quantity: 1 },
    repeatCost: null,
  });
  expect(() => parseDataset(dataset)).not.toThrow();
  const fruit = dataset.catalog.items[1]!;
  if (fruit.kind !== "lucaFruit") throw new Error("样本缺少果实");
  fruit.source = "wonder";
  fruit.neighborId = null;
  expect(validateDataset(dataset).map((issue) => issue.message)).toContain(
    "Missing wonder keepsake",
  );
});

test("友邻事件奖组单独引用套组内的创想卡，称号按共通解锁，语言间不改条件", () => {
  const dataset = datasetFixture();
  const { neighbors, catalog } = dataset;
  const owner = neighbor(11);
  neighbors.neighbors.push(owner);
  neighbors.commonUnlocks.push({
    unlockLevel: 6,
    name: "专属称号",
    description: null,
    unlocksExclusiveTitles: true,
  });
  neighbors.rewardEvents.push(
    { id: 6, kind: "inspoCard", minBondLevel: 3 },
    { id: 7, kind: "inspoCard", minBondLevel: 4 },
  );
  owner.exclusiveRewards = {
    furnitureCollectionId: 10,
    inspoCardIds: [1],
    titleIds: [4, 5],
    recipeItemId: null,
    clothingItemIds: [],
  };
  catalog.collections.push(collection(10, "furniture", [2]));
  catalog.items.push(
    {
      ...material(1),
      kind: "inspoCard",
      inspoBoxId: null,
      craftingRecipe: { productItemId: 2, craftingMaterials: null },
      front: { background: null },
    },
    {
      ...material(2),
      kind: "furniture",
      image: { assetId: "chair", variant: "icon" },
      areaLoad: null,
      furnitureType: null,
      size: null,
    },
  );
  catalog.rewardDisplays.push(
    { id: 4, kind: "titlePrefix", name: "蛮蛮的", description: null, image: null },
    { id: 5, kind: "titleSuffix", name: "首席导演", description: null, image: null },
  );
  const translated = parseDataset(dataset);
  translated.context.locale = "en";
  translated.neighbors.commonUnlocks[0]!.name = "Exclusive title";
  const check = () => assertDatasetLocale(translated, "en", dataset);
  check();
  translated.neighbors.rewardEvents[0]!.minBondLevel = 2;
  expect(check).toThrow(/友邻奖励事件/);
  translated.neighbors.rewardEvents[0]!.minBondLevel = 3;
  translated.neighbors.commonUnlocks[0]!.unlocksExclusiveTitles = false;
  expect(check).toThrow(/友邻共通解锁/);
  translated.neighbors.commonUnlocks[0]!.unlocksExclusiveTitles = true;
  translated.neighbors.neighbors[0]!.exclusiveRewards!.inspoCardIds = [];
  expect(check).toThrow(/友邻专属奖励/);
  neighbors.commonUnlocks[0]!.unlocksExclusiveTitles = false;
  expect(() => parseDataset(dataset)).toThrow(/Missing exclusive title unlock/);
  neighbors.commonUnlocks[0]!.unlocksExclusiveTitles = true;
  owner.exclusiveRewards.inspoCardIds = [1, 1];
  expect(() => parseDataset(dataset)).toThrow(/Event card IDs/);
  owner.exclusiveRewards.inspoCardIds = [2];
  expect(() => parseDataset(dataset)).toThrow(/does not teach/);
  owner.exclusiveRewards.inspoCardIds = [1];
  neighbors.rewardEvents[0]!.id = 7;
  expect(() => parseDataset(dataset)).toThrow(/Reward event IDs/);
  neighbors.rewardEvents = [];
  expect(() => parseDataset(dataset)).toThrow(/Missing reward event/);
});
