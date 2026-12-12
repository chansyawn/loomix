import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { PurchaseOffer } from "@loomix/schema/catalog";
import { expect, test } from "vite-plus/test";
import { emptyDataset } from "@loomix/schema/dataset";
import { imageIndexFixture, fixtureContext, fixtureSource, addFixtureRecords } from "./fixture";
import { projectFixtureCatalog } from "./fixture";
import { relatedItemLocation } from "../entry-location";

test("工具皮肤与普通穿搭分流，并携带原始获取提示", () => {
  const { catalog, gameplayTags } = emptyDataset(fixtureContext, fixtureSource);
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "dressUp", id: 1, name: "围巾", category: "围巾" },
    { kind: "dressUp", id: 2, name: "贝壳水壶", category: "工具", acquisitionHints: ["活动奖励"] },
    { kind: "dressUp", id: 3, name: "星光鱼竿", category: "工具" },
  );
  const view = projectFixtureCatalog(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(view.dressUp.items.map(({ id }) => id)).toEqual([1]);
  expect(view.dressUp.toolSkins).toMatchObject([
    { id: 2, acquisitionHints: ["活动奖励"] },
    { id: 3, acquisitionHints: null },
  ]);
});

test("外观按 ID 聚合解锁卡，卡面复用目标图标，报价归各自交付物", () => {
  const { catalog, gameplayTags } = emptyDataset(fixtureContext, fixtureSource);
  const front = { background: { assetId: "底纹", variant: "card-background" as const } };
  const appearance = {
    kind: "appearance" as const,
    name: "卷发",
    category: "发型",
    quality: null,
    description: null,
    image: { assetId: "发型图标", variant: "icon" as const },
    tagIds: [],
    acquisitionHints: null,
  };
  const card = {
    kind: "appearanceUnlockCard" as const,
    name: "外观卡",
    description: null,
    image: null,
    quality: null,
    tagIds: [],
    front,
    unlocksAppearanceId: 20,
    acquisitionHints: ["络米电视购"],
  };
  catalog.items.push(
    { ...appearance, id: 20 },
    { ...appearance, id: 21 },
    ...[1, 2, 3].map((id) => ({ ...card, id, front: id === 2 ? null : front })),
  );
  addFixtureRecords(catalog, gameplayTags, { kind: "material", id: 8, name: "足迹" });
  catalog.shops.push({ id: "loomixMart", name: "络米电视购", paymentNote: "支付说明" });
  for (const id of [20, 1, 3])
    catalog.purchaseOffers.push({
      id: `loomixMart:${id}`,
      shopId: "loomixMart",
      deliveredItemId: id,
      currencyItemId: 8,
      price: { kind: "fixed", amount: id === 20 ? 1 : 2500 },
      note: "购买说明",
    });
  const view = projectFixtureCatalog(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(view.dressUp.appearances).toMatchObject([
    {
      id: 20,
      image: "发型图标",
      unlockCards: [
        {
          id: 1,
          face: { background: { file: "底纹" }, foreground: "发型图标" },
          acquisitionHints: ["络米电视购"],
        },
        { id: 2, face: { background: null, foreground: "发型图标" } },
        { id: 3, face: { background: { file: "底纹" }, foreground: "发型图标" } },
      ],
    },
    { id: 21, unlockCards: [] },
  ]);
  expect(view.purchaseQuotes.get(20)?.[0]?.prices[0]?.priceLabel).toBe("1 足迹");
  expect(view.purchaseQuotes.get(1)).toMatchObject([
    {
      name: "络米电视购",
      paymentNote: "支付说明",
      prices: [{ priceLabel: "2500 足迹", note: "购买说明" }],
    },
  ]);
  expect(view.purchaseQuotes.get(2)).toBeUndefined();
  expect(relatedItemLocation(view.ingredientItemsById.get(1)!)).toMatchObject({
    hash: "appearance-unlock-cards",
  });
  expect(relatedItemLocation(view.ingredientItemsById.get(2)!)).toMatchObject({
    params: { id: "20" },
    hash: undefined,
  });
});

test("仅供引用物品保留在目录中，关联视图索引只包含正式物品", () => {
  const { catalog, gameplayTags } = emptyDataset(fixtureContext, fixtureSource);
  const base = { name: "材料", image: null, quality: null, description: null };
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      ...base,
      id: 1,
      kind: "material",
      category: null,
    },
    { ...base, id: 2, kind: "reference" },
  );
  const view = projectFixtureCatalog(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(view.miscellaneous.map((item) => item.id)).toEqual([1]);
  expect(view.ingredientItemsById.has(2)).toBe(false);
  expect(catalog.items.some(({ id }) => id === 2)).toBe(true);
});

test("external appearance records retain their identity without entering item lists", () => {
  const { catalog, gameplayTags } = emptyDataset(fixtureContext, fixtureSource);
  addFixtureRecords(catalog, gameplayTags, {
    kind: "appearance",
    id: 8,
    name: "发型",
    category: "发型",
    image: null,
    quality: null,
    description: null,
  });
  expect(
    projectFixtureCatalog(
      catalog,
      imageIndexFixture(catalog),
      createGameplayTagIndex(gameplayTags.tags),
    ).dressUp.appearances[0].id,
  ).toBe(8);
});

test("有图和缺图的友邻装扮均进入专属列表", () => {
  const { catalog, gameplayTags } = emptyDataset(fixtureContext, fixtureSource);
  const file = `assets/${"a".repeat(64)}.webp`;
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      id: 9,
      name: "丰年连衣裙",
      kind: "neighborOutfit",
      slotName: "连衣裙",
      image: null,
      quality: 1,
      neighborId: 1010,
      bodyTypes: ["medium", "big"],
    },
    {
      id: 10,
      name: "丰年手套",
      kind: "neighborOutfit",
      slotName: "手套",
      image: { assetId: file, variant: "icon" },
      bodyTypes: ["small"],
    },
  );
  addFixtureRecords(catalog, gameplayTags, { kind: "material", id: 200014, name: "友邻服饰币" });
  catalog.shops.push({
    id: "neighborWardrobe",
    name: "友邻衣橱",
    paymentNote: "使用友邻服饰币时，余额不足可用等额碎钱补足。",
  });
  const freeOffer: PurchaseOffer = {
    id: "neighborWardrobe:50",
    shopId: "neighborWardrobe",
    deliveredItemId: 10,
    currencyItemId: 200014,
    price: { kind: "fixed", amount: 0 },
    note: "任务/限时货架",
  };
  catalog.purchaseOffers.push(
    freeOffer,
    { ...freeOffer, id: "neighborWardrobe:51" },
    { ...freeOffer, id: "neighborWardrobe:52", price: { kind: "fixed", amount: 20 } },
  );
  const view = projectFixtureCatalog(
    catalog,
    imageIndexFixture(catalog),
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(view.dressUp.items).toEqual([]);
  expect(view.dressUp.appearances).toEqual([]);
  expect(view.dressUp.neighborOutfit).toMatchObject([
    {
      id: 9,
      name: "丰年连衣裙",
      image: null,
      slotName: "连衣裙",
      quality: 1,
      bodyTypes: ["medium", "big"],
      priceLabel: null,
    },
    {
      id: 10,
      name: "丰年手套",
      image: file,
      slotName: "手套",
      bodyTypes: ["small"],
      priceLabel: "0 友邻服饰币 / 20 友邻服饰币",
    },
  ]);
  expect(view.ingredientItemsById.get(9)).toMatchObject({
    catalogCategory: "neighborOutfit",
    browsable: false,
  });
});

test("creature details retain scientific names", () => {
  const { catalog, gameplayTags } = emptyDataset(fixtureContext, fixtureSource);
  addFixtureRecords(catalog, gameplayTags, {
    id: 1,
    name: "三色锦鲤",
    kind: "creature",
    category: "水生生物",
    image: null,
    description: null,
    quality: 2,
    region: null,
    habitat: null,
    activeSeasons: null,
    activeTimes: null,
    activeWeather: null,
    sizeRange: null,
    scientificName: "Cyprinus carpio",
    size: null,
    grades: null,
  });

  expect(
    projectFixtureCatalog(
      catalog,
      imageIndexFixture(catalog),
      createGameplayTagIndex(gameplayTags.tags),
    ).creatures.items[0],
  ).toMatchObject({
    scientificName: "Cyprinus carpio",
  });
});

test("dish details retain tastes, structured effects and unlock requirements", () => {
  const { catalog, gameplayTags } = emptyDataset(fixtureContext, fixtureSource);
  addFixtureRecords(catalog, gameplayTags, {
    id: 1,
    name: "星露烤鱼",
    kind: "dish",
    category: null,
    image: null,
    description: null,
    quality: 2,
    galaxyFlavor: "禾夏风味",
    strength: 40,
    effects: [
      {
        effectId: 1000201,
        name: "大力播洒 一阶",
        description: "浇水或施肥范围提升",
        level: 1,
        uses: null,
        durationSeconds: 10,
      },
    ],
    cooking: {
      difficultyId: 2,
      cookwareId: 1,
      difficulty: "招牌",
      cookware: "烤箱",
      tastes: ["sweet", "salty"],
      slots: [],
      chanceSource: null,
      unlockCondition: { kind: "chefLevelGreaterOrEqual", level: 5 },
    },
  });

  const index = imageIndexFixture(catalog);
  const entries = ["a", "b"].map((char, index) => {
    const assetId = char.repeat(64);
    const image = { assetId, variant: "concept-icon" as const };
    return { id: index + 1, name: "招牌", image };
  });
  for (const { image } of entries)
    index.images.push({
      ...image,
      file: `assets/${image.assetId}.webp`,
      sha256: image.assetId,
      bytes: 1,
      width: 1,
      height: 1,
    });
  index.conceptIcons.difficulties = entries;
  index.conceptIcons.cookware = [{ ...entries[0], name: "烤箱" }];
  index.conceptIcons.effects = [{ ...entries[0], id: 1000201, name: "大力播洒 一阶" }];
  const { dishes } = projectFixtureCatalog(
    catalog,
    index,
    createGameplayTagIndex(gameplayTags.tags),
  );
  expect(dishes.difficultyIcons?.get("2")).toEqual(dishes.items[0].difficultyIcon);
  expect(dishes.items[0]).toMatchObject({
    strength: 40,
    difficultyIcon: { file: index.images.at(-1)?.file, tone: "monochrome" },
    cookwareIcon: { file: index.images.at(-2)?.file, tone: "original" },
    effects: [{ name: "大力播洒 一阶", durationSeconds: 10, icon: { tone: "monochrome" } }],
    tastes: ["sweet", "salty"],
    cookware: { value: "1", label: "烤箱" },
    unlockCondition: { kind: "chefLevelGreaterOrEqual", level: 5 },
  });
});
