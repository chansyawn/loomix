import { emptyConceptIcons, videoPoster } from "../src/assets/index.ts";
import { expect, test } from "vite-plus/test";
import { assertDatasetLocale, parseDataset, validateDataset } from "../src/dataset/index.ts";
import { CatalogSchema, CookingRecipeSchema } from "../src/catalog/index.ts";
import type { GiftBox, ItemOf } from "../src/catalog/index.ts";
import {
  staticViewPaths,
  websiteViewLocales,
  viewFile,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  parseWebsiteResources,
  projectLifeGuide,
  WebsiteResourceManifestSchema,
} from "../src/website-resources/index.ts";
import { referencedImages } from "../src/dataset/images.ts";
import { VignetteSchema } from "../src/vignettes/index.ts";
import {
  collection,
  context,
  datasetFixture,
  dish,
  material,
  neighbor,
  plant,
  reference,
  seed,
  source,
  vignette,
} from "./fixture.ts";

test("小栖地的生物和友邻只能是单个 ID 或空值", () => {
  const template = vignette();
  for (const field of ["creatureItemId", "neighborId"] as const) {
    for (const value of [null, 1])
      expect(VignetteSchema.safeParse({ ...template, [field]: value }).success).toBe(true);
    for (const value of [[], [1], [1, 2]])
      expect(VignetteSchema.safeParse({ ...template, [field]: value }).success).toBe(false);
  }
});

const messages = (dataset: ReturnType<typeof datasetFixture>) =>
  validateDataset(dataset).map((issue) => issue.message);

test("礼盒要求可追溯的来源与完整的正式奖励，赠送物可仅供引用", () => {
  const dataset = datasetFixture();
  const reward = { itemId: 2, quantity: 1, weight: 20 };
  const giftBox: GiftBox = {
    kind: "random",
    rewards: [reward],
    sources: [{ kind: "visitorGift", itemId: 3 }],
  };
  dataset.catalog.items = [
    { ...material(1), kind: "utilityItem", giftBox },
    material(2),
    reference(3),
  ];
  expect(parseDataset(dataset).catalog.items[0]).toMatchObject({ giftBox });
  for (const rewards of [
    [],
    [reward, reward],
    [{ ...reward, weight: 0 }],
    [{ ...reward, quantity: 0 }],
    ...[1, 3, 4].map((itemId) => [{ ...reward, itemId }]),
  ]) {
    giftBox.rewards = rewards;
    expect(() => parseDataset(dataset)).toThrow();
  }
  giftBox.rewards = [reward];
  giftBox.sources = [{ kind: "otherBox", itemId: 4 }];
  expect(messages(dataset)).toContain("Invalid source item 4");
  giftBox.sources = [{ kind: "otherBox", itemId: 3 }];
  expect(messages(dataset)).toContain("Gift box has no acquisition source");
  giftBox.sources = [
    { kind: "visitorGift", itemId: 3 },
    { kind: "visitorGift", itemId: 3 },
  ];
  expect(() => parseDataset(dataset)).toThrow();
  giftBox.sources = [{ kind: "shop", shopId: "galacticBazaar" }];
  expect(messages(dataset)).toContain("Unknown shop");
  dataset.catalog.shops = [{ id: "galacticBazaar", name: "星空街市" }];
  expect(messages(dataset)).toEqual([]);
  giftBox.sources = [];
  expect(messages(dataset)).toContain("Gift box has no acquisition source");
  dataset.catalog.purchaseOffers.push({
    id: "galacticBazaar:1",
    shopId: "galacticBazaar",
    deliveredItemId: 1,
    currencyItemId: 2,
    price: { kind: "fixed", amount: 30 },
  });
  expect(messages(dataset)).toEqual([]);
});

test("报价说明可以翻译，价格和支付货币的推断标记不能跨语言漂移", () => {
  const base = datasetFixture();
  base.catalog.shops = [{ id: "galacticBazaar", name: "星空街市" }];
  base.catalog.items = [material(3), reference(2)];
  base.catalog.purchaseOffers.push({
    id: "galacticBazaar:1",
    shopId: "galacticBazaar",
    deliveredItemId: 3,
    currencyItemId: 2,
    currencyFromText: true,
    price: { kind: "fixed", amount: 5 },
    note: "限时",
  });
  const translated = parseDataset(base);
  translated.context.locale = "en";
  const offer = translated.catalog.purchaseOffers[0]!;
  offer.note = "Limited time";
  const check = () => assertDatasetLocale(translated, "en", base);
  expect(check).not.toThrow();
  delete offer.currencyFromText;
  expect(check).toThrow("货币依据");
  offer.currencyFromText = true;
  offer.price = { kind: "fixed", amount: 4 };
  expect(check).toThrow("购买报价");
});

test("路面和印花组可以翻译，不能通过改语言改变解锁物品关联", () => {
  for (const key of ["roads", "decalGroups"] as const) {
    const base = datasetFixture();
    base.construction[key].push({ id: 5, name: "图案", image: null, unlockItemId: null });
    if (key === "decalGroups")
      base.construction.decals.push({ id: 6, name: "印花", image: null, groupId: 5 });
    const translated = parseDataset(base);
    translated.context.locale = "en";
    const entry = translated.construction[key][0]!;
    entry.name = "Pattern";
    const check = () => assertDatasetLocale(translated, "en", base);
    expect(check).not.toThrow();
    entry.unlockItemId = 5;
    expect(check).toThrow("解锁物品");
  }
});

test("采集奖励允许同物不同数量，拒绝部分权重、未收录的产物和错误的采集对象", () => {
  const dataset = datasetFixture();
  const { catalog } = dataset;
  const reward = { itemId: 2, quantity: 1, weight: 80 };
  const group = {
    id: "mining:1",
    activity: "mining" as const,
    itemId: 1,
    gatherCount: 5,
    rewards: [reward],
  };
  catalog.items = [reference(1), material(2), plant(3)];
  catalog.gathering = [{ ...group, rewards: [reward, { ...reward, quantity: 2, weight: 20 }] }];
  expect(parseDataset(dataset).catalog.gathering).toEqual(catalog.gathering);
  const mine = catalog.gathering[0];
  if (mine.activity !== "mining") throw new Error("缺少矿点");
  mine.rewards[1].specialDrop = true;
  expect(parseDataset(dataset).catalog.gathering).toEqual(catalog.gathering);
  mine.rewards = [{ ...reward, specialDrop: true, weight: null }];
  expect(() => parseDataset(dataset)).toThrow("Missing weight");
  delete mine.rewards[0].specialDrop;
  expect(parseDataset(dataset).catalog.gathering).toEqual(catalog.gathering);
  for (const entry of [
    reward,
    { ...reward, itemId: 1 },
    { ...reward, quantity: 3, weight: null },
  ]) {
    catalog.gathering = [{ ...group, rewards: [reward, entry] }];
    expect(() => parseDataset(dataset)).toThrow();
  }
  catalog.gathering = [{ ...group, id: "felling:3", activity: "felling", itemId: 3 }];
  expect(parseDataset(dataset).catalog.gathering).toEqual(catalog.gathering);
  catalog.gathering = [{ ...group, id: "felling:2", activity: "felling", itemId: 2 }];
  expect(() => parseDataset(dataset)).toThrow("Invalid gathering target");
});

test("限制跟随砍树创想卡，多个树种引用同一限制时数量必须一致", () => {
  const dataset = datasetFixture();
  const { catalog } = dataset;
  catalog.items = [
    plant(1),
    plant(2),
    material(3),
    reference(4),
    {
      ...material(5),
      kind: "inspoCard",
      inspoBoxId: null,
      front: { background: null },
      craftingRecipe: { productItemId: 6, craftingMaterials: null },
    },
    {
      ...material(6),
      kind: "furniture",
      areaLoad: null,
      size: null,
      furnitureType: null,
      image: { assetId: "product", variant: "icon" },
    },
  ];
  const card = { itemId: 5, quantity: 1, weight: 19 };
  const wood = { itemId: 3, quantity: 1, weight: 630 };
  const tree = (itemId: number, count: number) => ({
    id: `felling:${itemId}`,
    activity: "felling" as const,
    itemId,
    gatherCount: 3,
    rewards: [wood, { ...card, dailyDropLimit: { groupId: 1, count } }],
  });
  catalog.gathering = [tree(1, 2), tree(2, 2)];
  expect(parseDataset(dataset).catalog.gathering).toEqual(catalog.gathering);
  const translated = parseDataset(dataset);
  translated.context.locale = "en";
  const translatedTree = translated.catalog.gathering[0];
  if (translatedTree.activity !== "felling") throw new Error("缺少树木");
  delete translatedTree.rewards[1].dailyDropLimit;
  expect(() => assertDatasetLocale(translated, "en", dataset)).toThrow("采集组");
  catalog.gathering[1] = tree(2, 3);
  expect(() => parseDataset(dataset)).toThrow("Conflicting drop limit");
  catalog.gathering = [tree(1, 0)];
  expect(() => parseDataset(dataset)).toThrow();
  const dailyDropLimit = { groupId: 1, count: 2 };
  catalog.gathering[0].rewards = [{ ...wood, dailyDropLimit }];
  expect(() => parseDataset(dataset)).toThrow("Inspo Card");
  catalog.gathering[0].rewards = [{ ...wood, specialDrop: true }];
  expect(() => parseDataset(dataset)).toThrow("specialDrop");
  catalog.gathering[0].rewards = [{ ...card, weight: null, dailyDropLimit }];
  expect(() => parseDataset(dataset)).toThrow("Missing weight");
  const mine = { id: "mining:4", activity: "mining" as const, itemId: 4, gatherCount: 5 };
  catalog.gathering = [{ ...mine, rewards: [{ ...card, specialDrop: true }] }];
  expect(() => parseDataset(dataset)).toThrow("mining material");
  const markedCard = { ...card, dailyDropLimit };
  catalog.gathering = [{ ...mine, rewards: [markedCard] }];
  expect(() => parseDataset(dataset)).toThrow("dailyDropLimit");
});

test("树木可独立配置果实和砍树组，只有采集组决定砍树产物和数量", () => {
  const dataset = datasetFixture();
  const tree = { ...plant(3), fruitItemId: 2 };
  dataset.catalog.items = [plant(2), tree, reference(4)];
  expect(parseDataset(dataset).catalog.items[1]).toEqual(tree);
  dataset.catalog.gathering = [
    {
      id: "felling:3",
      activity: "felling",
      itemId: 3,
      gatherCount: 3,
      rewards: [
        { itemId: 2, quantity: 1, weight: 630 },
        { itemId: 2, quantity: 2, weight: 270 },
      ],
    },
  ];
  expect(parseDataset(dataset).catalog.gathering[0].rewards).toEqual(
    dataset.catalog.gathering[0].rewards,
  );
  tree.fruitItemId = 4;
  expect(parseDataset(dataset).catalog.items[1]).toEqual(tree);
  tree.fruitItemId = 5;
  expect(() => parseDataset(dataset)).toThrow(/Unknown .*5/);
  tree.fruitItemId = 2;
  expect(() =>
    parseDataset({
      ...dataset,
      catalog: { ...dataset.catalog, items: [plant(2), { ...tree, drops: null }] },
    }),
  ).toThrow(/drops/);
});

test("翻译不能改变有效的果实引用、伐木组顺序或奖励权重", () => {
  const base = datasetFixture();
  base.catalog.items = [{ ...plant(1), fruitItemId: 2 }, plant(2), plant(3)];
  base.catalog.gathering = [
    {
      id: "felling:1",
      activity: "felling",
      itemId: 1,
      gatherCount: 3,
      rewards: [
        { itemId: 2, quantity: 1, weight: 630 },
        { itemId: 3, quantity: 1, weight: 295 },
      ],
    },
  ];
  const translated = parseDataset(base);
  translated.context.locale = "ja";
  const tree = translated.catalog.items[0];
  if (tree.kind !== "plant") throw new Error("缺少树木");
  tree.name = "木";
  const validate = () => assertDatasetLocale(parseDataset(translated), "ja", base);
  validate();
  tree.fruitItemId = 3;
  expect(validate).toThrow(/树木果实/);
  tree.fruitItemId = 2;
  const rewards = translated.catalog.gathering[0].rewards;
  rewards.reverse();
  expect(validate).toThrow(/采集组/);
  rewards.reverse();
  rewards[0].weight = 631;
  expect(validate).toThrow(/采集组/);
});

test("小游戏直接提供礼盒获取依据，每种玩法和结果下的正式奖励必须唯一", () => {
  const dataset = datasetFixture();
  const { catalog } = dataset;
  const reward = { itemId: 2, quantity: 1, weight: 100 };
  catalog.items = [
    {
      ...material(1),
      kind: "utilityItem",
      giftBox: { kind: "random", rewards: [reward], sources: [] },
    },
    material(2),
    reference(3),
  ];
  const match = {
    id: 1,
    activity: "fish" as const,
    win: [{ ...reward, itemId: 1 }],
    draw: [reward],
    lose: [reward],
  };
  catalog.hangoutGames = [match];
  expect(parseDataset(dataset).catalog.hangoutGames).toEqual([match]);
  for (const lose of [
    [],
    [reward, reward],
    [{ ...reward, weight: 0 }],
    [{ ...reward, itemId: 3 }],
  ]) {
    catalog.hangoutGames = [{ ...match, lose }];
    expect(() => parseDataset(dataset)).toThrow();
  }
  catalog.hangoutGames = [match, { ...match, id: 2 }];
  expect(() => parseDataset(dataset)).toThrow("Duplicate identity fish");
  catalog.hangoutGames = [{ id: 2, activity: "treasure", reward: { itemId: 1, quantity: 1 } }];
  expect(messages(dataset)).toEqual([]);
  catalog.hangoutGames[0] = { id: 2, activity: "treasure", reward: { itemId: 2, quantity: 1 } };
  expect(messages(dataset)).toContain("Expected treasure gift box 2");
  expect(messages(dataset)).toContain("Gift box has no acquisition source");
});

test("各语言可独立补译，保留玩法标签身份、层级和物品关联", () => {
  const base = datasetFixture();
  base.gameplayTags.tags = [
    { id: 1, internalName: "分类", displayName: null, parentId: null },
    { id: 2, internalName: "食物", displayName: "食物", parentId: 1 },
  ];
  base.catalog.items = [{ ...material(11), tagIds: [2] }];
  const translated = parseDataset(base);
  translated.context.locale = "en";
  const [root, child] = translated.gameplayTags.tags;
  root.displayName = "Category";
  root.displayNameSupplemented = true;
  child.displayName = "Food";
  const check = () => assertDatasetLocale(translated, "en", base);
  expect(check).not.toThrow();
  translated.catalog.items = [{ ...material(11), tagIds: [1] }];
  expect(check).toThrow("物品玩法标签不符");
  translated.catalog.items = base.catalog.items;
  child.parentId = null;
  expect(check).toThrow("玩法标签身份或层级不符");
  child.parentId = 1;
  child.internalName = "食品";
  expect(check).toThrow("玩法标签身份或层级不符");
  translated.gameplayTags.tags.pop();
  expect(check).toThrow("玩法标签数量不符");
});

test("施肥道具须有肥料分支的用途标签及说明", () => {
  const dataset = datasetFixture();
  dataset.gameplayTags.tags.push(
    { id: 120795024, internalName: "肥料袋", displayName: "肥料", parentId: null },
    { id: 753781970, internalName: "增产肥", displayName: null, parentId: 120795024 },
  );
  const fertilizer: ItemOf<"utilityItem"> = {
    ...material(20080),
    kind: "utilityItem",
    tagIds: [753781970],
    description: "提升产生更多作物果实的概率",
  };
  dataset.catalog.items.push(fertilizer);
  const unsupported = "Utility item 20080 has no supported use";
  expect(messages(dataset)).not.toContain(unsupported);
  fertilizer.description = null;
  expect(messages(dataset)).toContain(unsupported);
  fertilizer.description = "说明";
  fertilizer.tagIds = [120795024];
  expect(messages(dataset)).toContain(unsupported);
});

test("获取提示按来源区分，保留同文和缺名，拒绝重复身份、空列表和错误范围", () => {
  const dataset = datasetFixture();
  const entry = {
    ...material(1),
    acquisitionHints: [
      { sourceId: 178, label: "完成友邻事件" },
      { sourceId: 153, label: "完成友邻事件" },
      { sourceId: 100, label: null },
    ],
  };
  dataset.catalog.items = [entry];
  dataset.catalog.collections = [collection(2, "furniture", null)];
  expect(parseDataset(dataset).catalog.items[0]).toMatchObject({
    acquisitionHints: entry.acquisitionHints,
  });
  for (const acquisitionHints of [
    [],
    ["采集"],
    [{ sourceId: 0, label: "采集" }],
    [{ sourceId: 1, label: " " }],
    [
      { sourceId: 1, label: "采集" },
      { sourceId: 1, label: "别名" },
    ],
    undefined,
  ])
    expect(
      CatalogSchema.safeParse({
        ...dataset.catalog,
        items: [{ ...entry, acquisitionHints }],
      }).success,
    ).toBe(false);
  const { acquisitionHints: _hints, ...group } = dataset.catalog.collections[0]!;
  expect(() =>
    parseDataset({
      ...dataset,
      catalog: {
        ...dataset.catalog,
        collections: [{ ...group, acquisitionHints: [{ sourceId: 178, label: "其他来源" }] }],
      },
    }),
  ).toThrow("178");
  expect(() =>
    parseDataset({ ...dataset, catalog: { ...dataset.catalog, collections: [group] } }),
  ).toThrow(/acquisitionHints/);
  expect(() =>
    parseDataset({
      ...dataset,
      catalog: { ...dataset.catalog, items: [{ ...reference(1), acquisitionHints: null }] },
    }),
  ).toThrow(/acquisitionHints/);
});

test("槽号允许空档，同一物品可被指定或作为唯一候选", () => {
  const fixed = { kind: "item" as const, position: 1, itemId: 24 };
  const tags = {
    kind: "tags" as const,
    position: 3,
    itemIds: [24],
    expression: { kind: "tag" as const, tagId: 10 },
  };
  const cookingRecipe = {
    difficultyId: null,
    cookwareId: null,
    difficulty: null,
    unlockCondition: null,
    cookware: null,
    tastes: null,
    slots: [fixed, tags],
    chanceSource: null,
  };
  expect(CookingRecipeSchema.parse(cookingRecipe)).toEqual(cookingRecipe);
  for (const slots of [
    [tags, fixed],
    [fixed, fixed],
    [{ ...fixed, position: 0 }],
    [{ ...fixed, position: 5 }],
    [{ ...tags, itemIds: [24, 24] }],
    [{ ...fixed, itemIds: [24] }],
  ])
    expect(CookingRecipeSchema.safeParse({ ...cookingRecipe, slots }).success).toBe(false);
  const dataset = datasetFixture();
  dataset.catalog.items = [{ ...dish(2), cookingRecipe }];
  expect(messages(dataset)).toContain("Unknown item 24");
  dataset.catalog.items.push(reference(24));
  expect(messages(dataset)).not.toContain("Unknown item 24");
});

test("菜谱物品关联有烹饪配置的菜肴，卡面可引用成品图", () => {
  const dataset = datasetFixture();
  const product = dish(2);
  product.image = { assetId: "dish", variant: "icon" };
  const card: ItemOf<"cookingRecipeItem"> = {
    ...material(1),
    kind: "cookingRecipeItem",
    dishId: 2,
    front: { background: { assetId: "recipe-bg", variant: "card-background" } },
  };
  dataset.catalog.items = [card, product];
  expect(messages(dataset)).toContain("Expected dish with cooking recipe 2");
  product.cookingRecipe = {
    chanceSource: null,
    slots: [],
    tastes: null,
    difficultyId: null,
    cookwareId: null,
    difficulty: null,
    cookware: null,
    unlockCondition: null,
  };
  expect(messages(dataset)).toEqual([]);
  expect(referencedImages(dataset)).toContainEqual(card.front.background);
  product.image = null;
  expect(messages(dataset)).toContain("Missing usable foreground for cooking recipe item 1");
  card.dishId = 1;
  expect(messages(dataset)).toContain("Expected dish with cooking recipe 1");
});

test("创想卡缺少卡底时保留配方及可用成品图", () => {
  const dataset = datasetFixture();
  const card: ItemOf<"inspoCard"> = {
    ...material(1),
    kind: "inspoCard",
    inspoBoxId: null,
    craftingRecipe: { productItemId: 2, craftingMaterials: [{ itemId: 3, quantity: 5 }] },
    front: { background: null },
  };
  const product: ItemOf<"furniture"> = {
    ...material(2),
    kind: "furniture",
    areaLoad: null,

    furnitureType: null,
    size: null,
    image: { assetId: "product", variant: "icon" },
  };
  dataset.catalog.items = [card, product, material(3)];
  const parsed = parseDataset(dataset);
  expect(parsed.catalog.items[0]).toEqual(card);
  expect(referencedImages(parsed)).toEqual([product.image]);
});

test("房屋建材和订单图纸须引用目录物品，且同阶段的建材唯一", () => {
  const dataset = datasetFixture();
  const owner = neighbor(11);
  const upgrade = {
    materials: [{ itemId: 10, quantity: 15 }],
    blueprint: { itemId: 20, quantity: 1 },
  };
  owner.house = {
    stages: [{ id: 1012, level: 2, name: "特色小屋", description: null, image: null, upgrade }],
  };
  dataset.neighbors.neighbors.push(owner);
  expect(messages(dataset)).toEqual([
    "Unknown material 10",
    "Expected neighbor house blueprint 20",
  ]);
  dataset.catalog.items.push(material(10), reference(20));
  expect(messages(dataset)).toEqual(["Expected neighbor house blueprint 20"]);
  const blueprint: ItemOf<"neighborHouseBlueprint"> = {
    ...material(20),
    kind: "neighborHouseBlueprint",
    image: { assetId: "plan", variant: "illustration" },
  };
  dataset.catalog.items[1] = blueprint;
  expect(parseDataset(dataset)).toEqual(dataset);
  upgrade.materials.push({ itemId: 10, quantity: 5 });
  expect(messages(dataset)).toContain("Duplicate identity 10");
  owner.house.stages[0]!.upgrade = null;
  expect(messages(dataset)).toEqual(["Blueprint 20 has no house upgrade"]);
});

test("故事奖励需要有效物品，升级等级和共通解锁等级各自唯一", () => {
  const dataset = datasetFixture();
  const owner = neighbor(11);
  owner.stories.push({
    chapter: 1,
    title: "初遇",
    unlockLevel: 2,
    readingReward: { itemId: 200002, quantity: 100 },
    paragraphs: [{ text: "见面了", image: null, layout: "text" }],
  });
  owner.upgrades.push({
    targetLevel: 2,
    memoTitle: null,
    routes: [{ route: "default", kind: "secondEncounter" }],
  });
  dataset.neighbors.neighbors.push(owner);
  dataset.neighbors.commonUnlocks.push({
    unlockLevel: 2,
    name: "故事",
    description: null,
    unlocksExclusiveTitles: false,
  });
  expect(messages(dataset)).toContain("Unknown reward 200002");
  dataset.catalog.items.push(reference(200002));
  expect(parseDataset(dataset)).toEqual(dataset);
  owner.upgrades.push(owner.upgrades[0]!);
  dataset.neighbors.commonUnlocks.push(dataset.neighbors.commonUnlocks[0]!);
  expect(messages(dataset)).toEqual(["Duplicate identity 2", "Duplicate identity 2"]);
});

test("物品和集合的正式契约拒绝旧获取字段", () => {
  const item = plant(1);
  const group = collection(10, "plant", [1]);
  const catalog = {
    items: [item],
    collections: [group],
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
  expect(CatalogSchema.parse(catalog)).toEqual(catalog);
  expect(() =>
    CatalogSchema.parse({ ...catalog, items: [{ ...item, acquisition: null }] }),
  ).toThrow("acquisition");
  expect(() =>
    CatalogSchema.parse({ ...catalog, collections: [{ ...group, acquisition: null }] }),
  ).toThrow("acquisition");
});

test("杂交配方仅引用同一集合的正式植物并允许相同亲本", () => {
  const dataset = datasetFixture();
  dataset.catalog.items.push(plant(1), plant(2), plant(3));
  const group = collection(10, "plant", [1, 2]);
  const recipe = { parentItemIds: [1, 1] as [number, number], productItemId: 2 };
  group.flowerBreeding = [recipe];
  dataset.catalog.collections.push(group);
  expect(parseDataset(dataset)).toEqual(dataset);
  group.flowerBreeding.push(recipe);
  expect(messages(dataset)).toContain("Duplicate identity 1:1:2");
  group.flowerBreeding = [{ ...recipe, productItemId: 3 }];
  expect(messages(dataset)).toContain("Unknown plant collection member 3");
  group.flowerBreeding = [];
  expect(() => parseDataset(dataset)).toThrow("flowerBreeding");
});

test("小栖地的引用须由同一数据集覆盖", () => {
  const dataset = datasetFixture();
  const entry = vignette();
  dataset.vignettes.templates.push(entry);
  dataset.vignettes.fallbackItems.push({ id: 2, name: "花株" });
  expect(messages(dataset)).toEqual([]);
  expect(referencedImages(dataset)).toEqual([entry.illustration]);

  dataset.vignettes.templates.push({
    ...entry,
    requirements: [
      {
        ...entry.requirements[0]!,
        support: { allTagIds: [5] },
        examples: [{ itemId: 6, quantity: 1 }],
      },
    ],
  });
  dataset.catalog.items.push(material(2));
  entry.creatureItemId = 2;
  entry.neighborId = 3;
  expect(messages(dataset)).toEqual(
    expect.arrayContaining([
      "Duplicate identity 1002",
      "Unknown vignette item 6",
      "Unknown vignette tag 5",
      "Invalid vignette creature 2",
      "Unknown vignette neighbor 3",
      "Unneeded vignette fallback 2",
    ]),
  );
});

function websiteManifest() {
  const file = { bytes: 1, sha256: "a".repeat(64) };
  return {
    ...context,
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
    source,
    imageIndex: file,
    languages: Object.fromEntries(
      websiteViewLocales.map((locale) => [locale, { dataset: file, searchIndex: file }]),
    ),
    views: {
      files: websiteViewLocales.flatMap((locale) =>
        staticViewPaths.map((view) => ({ ...file, path: viewFile(locale, view) })),
      ),
      imageInventory: file,
      videoInventory: file,
    },
  };
}

test("网站资源清单须包含唯一的派生路径，图片索引须包含模板配图", () => {
  const dataset = datasetFixture();
  dataset.vignettes.templates.push(vignette());
  dataset.catalog.items.push(material(2));
  const manifest = websiteManifest();
  const first = manifest.views.files[0];
  for (const files of [manifest.views.files.slice(1), [...manifest.views.files, first]]) {
    expect(() =>
      WebsiteResourceManifestSchema.parse({ ...manifest, views: { ...manifest.views, files } }),
    ).toThrow("Invalid website view paths");
  }
  expect(() =>
    parseWebsiteResources({
      manifest,
      dataset,
      videoInventory: [],
      searchIndex: [],
      imageIndex: { conceptIcons: emptyConceptIcons(), images: [] },
    }),
  ).toThrow("Missing image flowerbed:illustration");
  const assetId = "a".repeat(64);
  expect(() =>
    parseWebsiteResources({
      manifest,
      dataset: datasetFixture(),
      videoInventory: [],
      searchIndex: [],
      imageIndex: {
        images: [],
        conceptIcons: {
          ...emptyConceptIcons(),
          habits: [{ id: 1, name: "白天出没", image: { assetId, variant: "concept-icon" } }],
        },
      },
    }),
  ).toThrow(`Missing image ${assetId}:concept-icon`);
});

test("生活指南按来源选择设备视频和封面，多个来源可共用同一 MP4", () => {
  const dataset = datasetFixture();
  const icon = { assetId: "category", variant: "icon" as const };
  const keyboard = { title: "拾取", body: [{ text: "按键" }], image: null, video: "a".repeat(64) };
  const touch = { ...keyboard, body: [{ text: "点击" }], video: "b".repeat(64) };
  dataset.lifeGuide.categories.push({ id: 1, name: "基础", icon });
  dataset.lifeGuide.pages.push({ id: 1, categoryId: 1, groupId: 1, page: 1, keyboard, touch });
  const file = "c".repeat(64);
  const videos = [keyboard, touch].map(({ video }) => ({
    assetId: video,
    sha256: file,
    width: 256,
    height: 256,
    durationMs: 1500,
    bytes: 100,
  }));
  const images = [icon, videoPoster(keyboard.video), videoPoster(touch.video)].map((ref, index) => {
    const sha256 = String(index).repeat(64);
    return { ...ref, file: `assets/${sha256}.webp`, sha256, width: 256, height: 256, bytes: 10 };
  });
  const resources = {
    manifest: websiteManifest(),
    dataset,
    searchIndex: [],
    imageIndex: { conceptIcons: emptyConceptIcons(), images },
    videoInventory: videos,
  };
  const { imageIndex, videoInventory } = parseWebsiteResources(resources);
  const [page] = projectLifeGuide(dataset.lifeGuide, imageIndex, videoInventory).pages;
  expect(page.keyboard.video).toEqual({
    file: `assets/${file}.mp4`,
    poster: images[1].file,
    width: 256,
    height: 256,
    durationMs: 1500,
  });
  expect(page.touch?.video).toEqual({ ...page.keyboard.video, poster: images[2].file });
  expect(() => parseWebsiteResources({ ...resources, videoInventory: videos.slice(1) })).toThrow(
    "缺少视频",
  );
  expect(() =>
    parseWebsiteResources({ ...resources, videoInventory: [...videos, videos[0]] }),
  ).toThrow("重复的来源");
  expect(() =>
    parseWebsiteResources({
      ...resources,
      videoInventory: [videos[0], { ...videos[1], durationMs: 3000 }],
    }),
  ).toThrow("视频文件元数据冲突");
  expect(() =>
    parseWebsiteResources({
      ...resources,
      imageIndex: { ...imageIndex, images: images.slice(0, 2) },
    }),
  ).toThrow("video-poster");
});

test("网站资源清单要求全量资料和全局图片索引，独立于提取资料格式", () => {
  const manifest = websiteManifest();
  expect(WebsiteResourceManifestSchema.parse(manifest).datasetId).toBe(context.datasetId);
  expect(() =>
    WebsiteResourceManifestSchema.parse({ ...manifest, formatVersion: context.formatVersion }),
  ).toThrow();
  expect(() => WebsiteResourceManifestSchema.parse({ ...manifest, dataset: undefined })).toThrow();
  expect(() =>
    WebsiteResourceManifestSchema.parse({ ...manifest, imageIndex: undefined }),
  ).toThrow();
});

test("创想卡要求可展示正面，并在独立空间校验卡集", () => {
  const dataset = datasetFixture();
  const product = material(2);
  const base = { assetId: "card-bg", variant: "card-background" } as const;
  const card: ItemOf<"inspoCard"> = {
    ...material(1),
    kind: "inspoCard",
    front: { background: base },
    inspoBoxId: 2,
    craftingRecipe: { productItemId: 2, craftingMaterials: [{ itemId: 3, quantity: 4 }] },
  };
  dataset.catalog.items.push(card, product, reference(3));
  dataset.catalog.inspoBoxes.push({
    id: 2,
    name: "卡集",
    acquisitionHint: null,
    image: null,
  });
  expect(messages(dataset)).toEqual(["Missing usable foreground for creation card 1"]);
  card.image = { assetId: "card-icon", variant: "icon" };
  expect(messages(dataset)).toEqual([]);
  expect(referencedImages(dataset)).toEqual([base, card.image]);
  card.inspoBoxId = 99;
  expect(messages(dataset)).toEqual([
    "Unknown creation card set 99",
    "Creation card set 2 has no admitted cards",
  ]);
});

test("星海引用校验检查归属、展示类型和图片覆盖", () => {
  const dataset = datasetFixture();
  dataset.catalog.items.push(reference(5), material(6));
  dataset.neighbors.neighbors.push(neighbor(11));
  const icon = { assetId: "islet-icon", variant: "icon" } as const;
  dataset.starsea.iconStyles.push({ id: 1, name: "河鱼", icon });
  dataset.starsea.islets.push({
    id: 2,
    name: "星屿",
    iconStyleId: 1,
    lockedHour: 12,
    requiredDistinctVisits: null,
    levelWeights: [100],
    illustration: null,
    displayedCreatureIds: [5],
    displayedSpecialtyIds: [6],
  });
  dataset.starsea.regions.push({
    id: 1,
    name: "禾夏H83区",
    galaxyName: "禾夏",
    unlockTip: null,
    map: null,
    stationImage: null,
    explorationIsletIds: [2],
    creatureSpawns: [],
    encounters: [{ neighborId: 11, candidateIsletIds: null }],
  });
  expect(messages(dataset)).toEqual([]);
  expect(referencedImages(dataset)).toEqual([icon]);
  const region = dataset.starsea.regions[0];
  region.map = {
    background: { assetId: "map", variant: "illustration" },
    gateIcon: icon,
    stationIcon: icon,
    station: { x: 0.5, y: 0.5 },
    islets: [{ id: 2, x: 0, y: 1 }],
    gates: [],
  };
  expect(messages(dataset)).toEqual([]);
  region.map.gates.push({ targetRegionId: 1, x: 0.5, y: 0.5 });
  region.map.islets[0].id = 3;
  expect(messages(dataset)).toEqual(
    expect.arrayContaining([
      "Duplicate identity 0.5,0.5",
      "Map must cover exactly the exploration islets",
      "Missing paired gate in another region",
    ]),
  );
  region.map.station.x = 1.1;
  expect(() => parseDataset(dataset)).toThrow();
  region.map = null;
  region.explorationIsletIds.push(2, 9);
  region.encounters.push({ neighborId: 14, candidateIsletIds: [8] });
  region.creatureSpawns.push({
    tagId: 37,
    variant: "regular",
    candidates: [
      { itemId: 5, weights: [1, 2, 3], vignetteId: 2001 },
      { itemId: 5, weights: [1, 2, 3], vignetteId: null },
    ],
  });
  dataset.starsea.flowerSpawns.push({ id: 99, itemIds: [6, 7, 8] });
  dataset.starsea.islets[0].displayedCreatureIds = [6, 7];
  expect(messages(dataset)).toEqual(
    expect.arrayContaining([
      "Duplicate identity 2",
      "Unknown islet 9",
      "Unknown neighbor 14",
      "Unknown islet 8",
      "Unknown spawn category 37",
      "Expected flower 6 in collection 99",
      "Duplicate identity 5",
      "Expected creature 5",
      "Unknown vignette 2001",
      "Expected creature or reference item 6",
      "Unknown item 7",
    ]),
  );
});

test("解析拒绝未知字段且不修改输入", () => {
  const dataset = datasetFixture();
  expect(parseDataset(dataset)).toEqual(dataset);
  expect(() => CatalogSchema.parse({ ...dataset.catalog, references: [] })).toThrow();
  expect(() => parseDataset({ ...dataset, world: {} })).toThrow();
  expect(() =>
    CatalogSchema.parse({ ...dataset.catalog, items: [{ ...material(1), trade: null }] }),
  ).toThrow();
  expect(dataset.catalog.items).toEqual([]);
});

test("正式物品与引用物品共享同一身份空间", () => {
  const dataset = datasetFixture();
  dataset.catalog.items.push(reference(1), material(1));
  dataset.catalog.collections.push(collection(2, "furniture", [1, 99]));
  const result = messages(dataset);
  expect(result).toContain("Duplicate identity 1");
  expect(result).toContain("Unknown furniture 1");
  expect(result).toContain("Unknown furniture 99");
});

test("未知成员与确认为空的成员保持区分", () => {
  const { catalog } = datasetFixture();
  catalog.collections.push(collection(1, "plant", null), collection(2, "plant", []));
  expect(() =>
    CatalogSchema.parse({
      ...catalog,
      collections: [{ ...collection(3, "plant", []), tagIds: [] }],
    }),
  ).toThrow();
  expect(CatalogSchema.parse(catalog).collections.map((entry) => entry.memberIds)).toEqual([
    null,
    [],
  ]);
});

test("种子内嵌生长配置，阶段必须指向正式植物", () => {
  const dataset = datasetFixture();
  const growth = {
    kind: "staged" as const,
    stages: [{ stageItemId: 20, relatedPlantId: 1 }],
  };
  dataset.catalog.items.push(reference(1), seed(10, growth), {
    ...material(20),
    kind: "growthStage",
    areaLoad: null,
  });
  expect(messages(dataset)).toContain("Unknown plant 1");
  dataset.catalog.items[0] = plant(1);
  expect(validateDataset(dataset)).toEqual([]);
});

test("服饰物品和套装只接受新版类别", () => {
  const dataset = datasetFixture();
  const item = { ...material(1), toolSkin: undefined, kind: "clothing" as const };
  const outfit = collection(2, "clothing", [item.id]);
  const catalog = { ...dataset.catalog, items: [item], collections: [outfit] };

  expect(parseDataset({ ...dataset, catalog }).catalog).toEqual(catalog);
  expect(
    CatalogSchema.safeParse({ ...catalog, items: [{ ...item, kind: "dressUp" }] }).success,
  ).toBe(false);
  expect(
    CatalogSchema.safeParse({
      ...catalog,
      collections: [{ ...outfit, memberKind: "dressUp" }],
    }).success,
  ).toBe(false);
});

test("友邻服饰必须关联已知友邻或玩家服饰", () => {
  const dataset = datasetFixture();
  const outfit: ItemOf<"neighborOutfit"> = {
    ...material(1160001),
    kind: "neighborOutfit",
    slotId: 5,
    slotName: "头戴物",
    neighborId: 11,
    playerItemId: 60001,
    bodyTypes: ["small", "big"],
  };
  dataset.neighbors.neighbors.push(neighbor(11));
  dataset.catalog.items.push(reference(60001), outfit);
  expect(parseDataset(dataset).catalog.items[1]).toEqual(outfit);
  expect(() =>
    CatalogSchema.parse({ ...dataset.catalog, items: [{ ...outfit, bodyTypes: [] }] }),
  ).toThrow();
  outfit.neighborId = 999;
  outfit.playerItemId = 2;
  dataset.catalog.items.push(material(2));
  const result = messages(dataset);
  expect(result).toContain("Unknown neighbor 999");
  expect(result).toContain("Unknown clothing/reference 2");
  outfit.neighborId = null;
  outfit.playerItemId = null;
  expect(messages(dataset)).toContain("Neighbor outfit needs a resolvable association");
});

test("友邻子数据按友邻内嵌，礼物引用物品与标签字典", () => {
  const dataset = datasetFixture();
  const owner = neighbor(11);
  owner.gifts.love = { itemIds: [1, 1], tagIds: [7] };
  owner.stories = [
    {
      chapter: 1,
      title: "故事",
      unlockLevel: 2,
      readingReward: { itemId: 99, quantity: 100 },
      paragraphs: [{ layout: "text", text: "正文", image: null }],
    },
    {
      chapter: 1,
      title: "故事",
      unlockLevel: 2,
      readingReward: { itemId: 99, quantity: 100 },
      paragraphs: [{ layout: "text", text: "正文", image: null }],
    },
  ];
  dataset.neighbors.neighbors.push(owner);
  const result = messages(dataset);
  expect(result).toContain("Duplicate identity 1");
  expect(result).toContain("Unknown item 1");
  expect(result).toContain("Unknown reward 99");
  expect(result).toContain("Unknown tag 7");
});

test("所有嵌套图片引用使用同一遍历并校验资源覆盖", () => {
  const dataset = datasetFixture();
  const image = { assetId: "source-image", variant: "icon" as const };
  const story = { assetId: "story", variant: "illustration" as const };
  const owner = neighbor(11);
  owner.stories = [
    {
      chapter: 1,
      title: "故事",
      unlockLevel: 2,
      readingReward: { itemId: 1, quantity: 100 },
      paragraphs: [{ layout: "image", text: null, image: story }],
    },
  ];
  dataset.neighbors.neighbors.push(owner);
  dataset.catalog.items.push({ ...material(1), image });
  expect(referencedImages(dataset)).toEqual([image, story]);
  expect(() =>
    parseWebsiteResources({
      manifest: websiteManifest(),
      dataset,
      videoInventory: [],
      searchIndex: [],
      imageIndex: { conceptIcons: emptyConceptIcons(), images: [] },
    }),
  ).toThrow("Missing image");
});
