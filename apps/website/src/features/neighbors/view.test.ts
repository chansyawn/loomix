import { expect, test } from "vite-plus/test";
import { createImageResolver } from "@loomix/schema/assets";
import { createWebsiteTagIndex } from "@/features/omnidex/data/website-tags";
import { itemGiftPreferences, toNeighborsView } from "./view";
import { neighborFixture } from "./fixture";
import { addFixtureRecords } from "@/features/omnidex/data/fixture";
import { personalGuide, bondGuides } from "./guides";
import { neighborProfileFields } from "./overview-fields";

test("具体礼物按物品 ID 和偏好等级反查友邻，忽略同号标签和重复点名", () => {
  const { database, mapping, gameplayTags } = neighborFixture();
  gameplayTags.tags.push({ id: 107, internalName: "同号标签", parentId: null, displayName: null });
  database.neighbors[1]!.gifts.favor = { itemIds: [107, 107], tagIds: [] };
  database.neighbors[3]!.gifts.love = { itemIds: [], tagIds: [107] };
  const image = createImageResolver(mapping);
  const tagIndex = createWebsiteTagIndex(gameplayTags.tags);
  expect(itemGiftPreferences(database, { id: 107, tagIds: [] }, tagIndex, image)).toMatchObject([
    { level: "love", neighbors: [{ id: 3, avatar: null, specified: true, tags: [] }] },
    {
      level: "favor",
      neighbors: [{ id: 2, avatar: `assets/${"c".repeat(64)}.webp`, specified: true, tags: [] }],
    },
    {
      level: "dislike",
      neighbors: [{ id: 1, avatar: `assets/${"c".repeat(64)}.webp`, specified: true, tags: [] }],
    },
  ]);
  expect(itemGiftPreferences(database, { id: 1, tagIds: [] }, tagIndex, image)).toEqual([]);
});

test("各等级独立匹配直接标签和祖先，同级合并指定物品和多条依据", () => {
  const { database, mapping, gameplayTags } = neighborFixture();
  gameplayTags.tags.push(
    { id: 3, internalName: "苹果", displayName: "苹果", parentId: 1 },
    { id: 4, internalName: "青苹果", displayName: "青苹果", parentId: 3 },
    { id: 5, internalName: "其他水果", displayName: "青苹果", parentId: 1 },
  );
  database.neighbors[0]!.gifts.love = { itemIds: [50], tagIds: [1, 4, 1] };
  database.neighbors[0]!.gifts.dislike = { itemIds: [], tagIds: [3] };
  database.neighbors[1]!.gifts.favor = { itemIds: [], tagIds: [4] };
  database.neighbors[3]!.gifts.dislike = { itemIds: [], tagIds: [5] };
  const preferences = (id: number, tagIds: number[]) =>
    itemGiftPreferences(
      database,
      { id, tagIds },
      createWebsiteTagIndex(gameplayTags.tags),
      createImageResolver(mapping),
    );
  expect(preferences(50, [4, 4])).toMatchObject([
    { level: "love", neighbors: [{ id: 1, specified: true, tags: ["树生水果", "青苹果"] }] },
    {
      level: "favor",
      neighbors: [
        { id: 1, specified: false, tags: ["树生水果"] },
        { id: 2, specified: false, tags: ["青苹果"] },
      ],
    },
    { level: "dislike", neighbors: [{ id: 1, specified: false, tags: ["苹果"] }] },
  ]);
  expect(preferences(51, [1])).toMatchObject([
    { level: "love", neighbors: [{ id: 1, specified: false, tags: ["树生水果"] }] },
    { level: "favor", neighbors: [{ id: 1, specified: false, tags: ["树生水果"] }] },
  ]);
});

function fixture() {
  const value = neighborFixture();
  return {
    ...value,
    view: toNeighborsView(
      value.database,
      value.mapping,
      value.catalog,
      createWebsiteTagIndex(value.gameplayTags.tags),
      new Map([1, 2, 4].map((id) => [id, { file: `${id}.webp`, tone: "monochrome" }])),
    ),
  };
}

test("derives neighbor relationships from their owning entities", () => {
  const { view } = fixture();
  expect(view.neighbors).toHaveLength(4);
  expect(view.neighbors[0].stories.map((story) => story.chapter)).toEqual([1, 2]);
});

test("derives deduplicated galaxies for card tags, tables and filters", () => {
  const { view } = fixture();
  expect(view.neighbors.map(({ galaxies }) => galaxies)).toEqual([
    ["禾夏"],
    ["禾夏"],
    ["帕沙"],
    ["帕沙"],
  ]);
  expect(view.galaxies).toEqual([
    { value: "1", label: "禾夏" },
    { value: "4", label: "帕沙" },
  ]);
});

test("selects the same portrait for cards and detail, with a role illustration fallback", () => {
  const { database, mapping, catalog, gameplayTags, view } = fixture();
  const favour = { image: `assets/${"b".repeat(64)}.webp`, label: "好感插画" };
  const role = { image: `assets/${"c".repeat(64)}.webp`, label: "头像" };
  expect(view.neighbors.map(({ portrait }) => portrait)).toEqual([favour, role, favour, null]);
  const missingAssets = {
    ...mapping,
    images: mapping.images.filter((entry) => entry.assetId !== "favour"),
  };
  const missingView = toNeighborsView(
    database,
    missingAssets,
    catalog,
    createWebsiteTagIndex(gameplayTags.tags),
  );
  expect(missingView.neighbors.map(({ portrait }) => portrait)).toEqual([role, role, null, null]);
});

test("formats profile fields for display", () => {
  const { view } = fixture();
  expect(view.neighbors[0].profile).toEqual({
    englishName: "Manna",
    nickname: "阿蛮",
    birthday: "2 月 22 日",
  });
  expect(view.neighbors[2].profile).toEqual({
    englishName: null,
    nickname: null,
    birthday: null,
  });
});

test("专属说明只关联对应的友邻和能力解锁等级", () => {
  const { view } = fixture();
  const bondLevels = view.neighbors[0]!.bondLevels;
  expect(personalGuide(11, 6).map((page) => page.id)).toEqual([903]);
  expect(personalGuide(1011, 2).map((page) => page.id)).toEqual([901]);
  expect(personalGuide(1011, 4)).toEqual([]);
  expect(personalGuide(1015, 6)).toEqual([]);
  expect(bondGuides(bondLevels).map((page) => page.id)).toEqual([137, 139, 145, 191]);
});

test("亲密度按升级条件与能力生成等级行，故事独立按章节展示", () => {
  const { view } = fixture();
  const levels = view.neighbors[0].bondLevels;
  expect(levels.map((entry) => entry.level)).toEqual([1, 2, 3, 6, 7]);
  expect(levels.find((entry) => entry.level === 6)?.unlocks).toMatchObject([
    { name: "米友家装", personal: false },
    { name: "切磋", personal: true, description: "可以和蛮蛮切磋" },
  ]);
  expect(view.neighbors[1].bondLevels.map((entry) => entry.level)).toEqual([1, 6]);
  expect(view.neighbors[0].stories[1]).toMatchObject({ chapter: 2, unlockLevel: 4, title: "归来" });
  expect(levels.flatMap((entry) => entry.conditions)).toEqual([
    { title: null, routes: ["与友邻再会"] },
    { title: "《寻物》", routes: ["星屿", "主星"] },
    { title: "完成备忘《约定》", routes: [] },
  ]);
});

test("隐藏只有编号的任务，保留同级能力附加条件和章节，并按奖励物品解析图标", () => {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  const neighbor = database.neighbors[0];
  neighbor.upgrades[2].routes = [{ route: "default", kind: "completeTask", taskId: 4266 }];
  neighbor.abilities[0].additionalRequirement = { description: "完成后续对话", taskId: 901 };
  neighbor.stories[0].unlockLevel = 2;
  neighbor.stories[0].readingReward = { itemId: 106, quantity: 17 };
  const detail = toNeighborsView(
    database,
    mapping,
    catalog,
    createWebsiteTagIndex(gameplayTags.tags),
  ).neighbors[0];
  expect(detail.bondLevels.find((entry) => entry.level === 2)).toMatchObject({
    conditions: [],
  });
  expect(detail.bondLevels.find((entry) => entry.level === 6)?.unlocks).toMatchObject([
    { additionalRequirement: null },
    { additionalRequirement: { description: "完成后续对话", taskId: 901 } },
  ]);
  expect(detail.stories).toMatchObject([
    {
      chapter: 1,
      unlockLevel: 2,
      readingReward: { name: "碎钱", quantity: 100, image: `assets/${"5".repeat(64)}.webp` },
    },
    {
      chapter: 2,
      unlockLevel: 2,
      readingReward: null,
    },
  ]);
});

test("隐藏任务编号时保留单线备忘标题和双路线中的再会条件", () => {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  database.neighbors[0].upgrades = [
    {
      targetLevel: 3,
      memoTitle: "《寻物》",
      routes: [{ route: "default", kind: "completeTask", taskId: 27 }],
    },
    {
      targetLevel: 2,
      memoTitle: null,
      routes: [
        { route: "homePlanet", kind: "completeTask", taskId: 91 },
        { route: "islet", kind: "secondEncounter" },
      ],
    },
  ];
  const { neighbors } = toNeighborsView(
    database,
    mapping,
    catalog,
    createWebsiteTagIndex(gameplayTags.tags),
  );
  expect(neighbors[0].bondLevels.flatMap((row) => row.conditions)).toEqual([
    { title: null, routes: ["主星", "星屿 · 与友邻再会"] },
    { title: "《寻物》", routes: [] },
  ]);
});

test("房屋升级保留图纸大图、建材图标和可跳转的建材条目", () => {
  const { view } = fixture();
  const house = view.neighbors[0].house;
  expect(house?.stages.map((stage) => stage.name)).toEqual(["蛮蛮的草顶小棚", "蛮蛮的小屋"]);
  expect(house?.stages[0].image).toBe(`assets/${"4".repeat(64)}.webp`);
  expect(house?.stages.map((stage) => stage.upgrade)).toEqual([
    null,
    {
      blueprint: {
        itemId: 29011,
        name: "桃穗侠舍小屋图纸",
        rarity: null,
        quantity: 1,
        image: `assets/${"6".repeat(64)}.webp`,
        browsable: false,
      },
      materials: [
        {
          itemId: 1201,
          name: "星星石",
          rarity: 1,
          quantity: 8,
          image: `assets/${"5".repeat(64)}.webp`,
          browsable: true,
        },
      ],
      materialsIncomplete: false,
    },
  ]);
  expect(view.neighbors[1].house).toBeNull();
});

test("隐藏仅供引用的喜好物品、缺译标签和空分组", () => {
  const { view } = fixture();
  expect(view.neighbors[0].preferences).toEqual([
    {
      level: "favor",
      name: "好感",
      icon: { file: "2.webp", tone: "monochrome" },
      items: [],
      tags: [{ id: 1, name: "树生水果", filterable: false }],
    },
  ]);
  expect(view.neighbors[2].preferences[0].items).toEqual([
    {
      id: 1201,
      name: "星星石",
      rarity: 1,
      recordId: 1201,
      image: `assets/${"5".repeat(64)}.webp`,
    },
  ]);
  expect(view.neighbors[1].preferences).toEqual([]);
});

test("喜好保留不可筛选的标签和没有详情的物品，仅对有效目标提供链接", () => {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  gameplayTags.tags.push({ id: 3, internalName: "颜色", displayName: "颜色", parentId: null });
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 300, kind: "neighborOutfit", name: "红衣", tagIds: [3] },
    {
      id: 301,
      kind: "inspoCard",
      name: "创想卡",
      craftingRecipe: { productItemId: 99, craftingMaterials: null },
    },
  );
  database.neighbors[0].gifts.love = { tagIds: [3, 1], itemIds: [300, 301] };
  const group = toNeighborsView(
    database,
    mapping,
    catalog,
    createWebsiteTagIndex(gameplayTags.tags),
  ).neighbors[0].preferences[0];
  expect(group.tags.map(({ id, filterable }) => [id, filterable])).toEqual([
    [3, true],
    [1, false],
  ]);
  expect(group.items.map(({ recordId }) => recordId)).toEqual([300, null]);
});

test("多星球只列出已知的星系归属，缺失的个人资料留空", () => {
  const fields = neighborProfileFields({
    ...fixture().view.neighbors[2],
    stars: [
      { name: "星球甲", galaxyIndex: 1, galaxy: "禾夏" },
      { name: "星球乙", galaxyIndex: null, galaxy: null },
    ],
  });
  expect(fields.map(({ label, value }) => [label, value])).toEqual([
    ["昵称", null],
    ["英文名", null],
    ["生日", null],
    ["所属星系", "星球甲 · 禾夏星系"],
    ["所属星球", "星球甲、星球乙"],
  ]);
});

test("拒绝未知喜好标签并省略未收录的物品", () => {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  database.neighbors[0]!.gifts.love = { itemIds: [106, 999], tagIds: [999] };
  expect(() =>
    toNeighborsView(database, mapping, catalog, createWebsiteTagIndex(gameplayTags.tags)),
  ).toThrow("Unknown GameplayTag 999");
  database.neighbors[0]!.gifts.love.tagIds = [1];
  expect(
    toNeighborsView(database, mapping, catalog, createWebsiteTagIndex(gameplayTags.tags))
      .neighbors[0].preferences[0],
  ).toEqual({
    level: "love",
    name: "喜爱",
    icon: null,
    items: [],
    tags: [{ id: 1, name: "树生水果", filterable: false }],
  });
});

test("missing portrait assets do not fall back to a star illustration", () => {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  const starOnly = { images: mapping.images.filter((entry) => entry.assetId === "star") };
  expect(
    toNeighborsView(database, starOnly, catalog, createWebsiteTagIndex(gameplayTags.tags))
      .neighbors[0].portrait,
  ).toBeNull();
});

test("preserves story layout intent when illustrations cannot be resolved", () => {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  const view = toNeighborsView(
    database,
    { ...mapping, images: [] },
    catalog,
    createWebsiteTagIndex(gameplayTags.tags),
  );
  expect(view.neighbors[0].stories.map((story) => story.paragraphs[0])).toEqual([
    expect.objectContaining({ layout: "image-left", image: null }),
    expect.objectContaining({ layout: "image", image: null }),
  ]);
});

test("友邻奖励按事件门槛和个人奖组排入等级行，同级卡片事件合并展示，称号独立", () => {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  const owner = database.neighbors[0]!;
  owner.exclusiveRewards = {
    furnitureCollectionId: 10,
    inspoCardIds: [101],
    recipeItemId: 102,
    clothingItemIds: [103],
    titleIds: [104, 105],
  };
  database.neighbors[1]!.exclusiveRewards = {
    furnitureCollectionId: 12,
    inspoCardIds: [],
    recipeItemId: null,
    clothingItemIds: [],
    titleIds: [106, 107],
  };
  database.rewardEvents = [
    { id: 6, kind: "inspoCard", minBondLevel: 4 },
    { id: 7, kind: "inspoCard", minBondLevel: 4 },
    { id: 16, kind: "recipe", minBondLevel: 3 },
    { id: 17, kind: "clothing", minBondLevel: 5 },
  ];
  database.commonUnlocks.push({
    unlockLevel: 7,
    name: "专属称号",
    description: null,
    unlocksExclusiveTitles: true,
  });
  const tags = createWebsiteTagIndex(gameplayTags.tags);
  const build = () => toNeighborsView(database, mapping, catalog, tags).neighbors;
  const [first, second] = build();
  const levels = first!.bondLevels;
  expect(
    levels
      .filter((row) => row.eventKinds.length)
      .map(({ level, eventKinds }) => [level, eventKinds]),
  ).toEqual([
    [3, ["recipe"]],
    [4, ["inspoCard"]],
    [5, ["clothing"]],
  ]);
  expect(levels.find((row) => row.level === 7)?.unlocks).toContainEqual(
    expect.objectContaining({ unlocksExclusiveTitles: true }),
  );
  expect(second!.bondLevels.flatMap((row) => row.eventKinds)).toEqual([]);
  database.rewardEvents[1]!.minBondLevel = 6;
  expect(
    build()[0]!
      .bondLevels.filter((row) => row.eventKinds.includes("inspoCard"))
      .map((row) => row.level),
  ).toEqual([4, 6]);
});
