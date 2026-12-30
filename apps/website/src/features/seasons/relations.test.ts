import { createImageResolver } from "@loomix/schema/assets";
import { emptyDataset, validateDataset } from "@loomix/schema/dataset";
import type { ThemeSeason } from "@loomix/schema/seasons";
import { expect, test } from "vite-plus/test";
import { projectConstruction } from "@/features/construction/data";
import { constructionSearch, queryFruits } from "@/features/construction/search";
import { indexRewards } from "@/features/entry-relations/reward-index";
import { neighborFixture } from "@/features/neighbors/fixture";
import { keepsakeTiers } from "@/features/neighbors/keepsake-tiers";
import { projectOmnidexBrowse, restoreOmnidexBrowse } from "@/features/omnidex/browse/data";
import { queryOmnidex } from "@/features/omnidex/browse/query";
import { omnidexSearchSchema, omnidexTabSearch } from "@/features/omnidex/browse/search";
import { addFixtureRecords, fixtureContext, fixtureSource } from "@/features/omnidex/data/fixture";
import { createOmnidexIndex } from "@/features/omnidex/data/omnidex";
import { createOmnidexDetailData } from "@/features/omnidex/entry-detail/data";
import { buildOmnidexDetailDocument } from "@/features/omnidex/entry-detail/document";
import { queryRewards } from "@/features/omnidex/rewards/query";
import { rewardItemLocation } from "@/features/omnidex/rewards/labels";
import {
  acquisitionHints,
  collectionSources,
  groupKeepsakeSources,
} from "@/features/omnidex/entry-detail/reward-model";
import {
  endedSeasons,
  regionPeriods,
  regionSeasonEnded,
  seasonOnServer,
  seasonsByDate,
  seasonStatus,
  selectSeason,
} from "./calendar";
import { indexSeasons } from "./relations";
import { seasonNavigation } from "./navigation-index";
import { keepsakeDifferences, sharedCompletion, wonderExchange } from "./reward-comparison";
import { markLink, seasonLocation, seasonsSearch, seasonViewSearch } from "./search";

function fixture() {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  const { database, mapping } = neighborFixture();
  dataset.neighbors = database;
  const { catalog, gameplayTags } = dataset;
  const amount = (itemId: number, quantity = 1) => ({ itemId, quantity });
  const fruit = { kind: "lucaFruit", sourceHint: "果实来源", preview: null, neighborId: null };
  addFixtureRecords(
    catalog,
    gameplayTags,
    { kind: "creature", id: 1, name: "白金龟" },
    { kind: "creature", id: 2, name: "同区域其他生物" },
    { kind: "furniture", id: 3, name: "双人椅" },
    {
      kind: "furniture",
      id: 4,
      name: "日常赠礼",
      acquisitionHints: [{ sourceId: 251, label: "开启沐雪季旅行惊喜箱" }],
    },
    { kind: "utilityItem", id: 5, name: "白色阿奇宝" },
    { kind: "utilityItem", id: 6, name: "雪泉阿奇宝" },
    { kind: "utilityItem", id: 7, name: "奇迹星铃" },
    { kind: "utilityItem", id: 8, name: "万象礼券" },
    { kind: "utilityItem", id: 9, name: "足迹" },
    {
      id: 10,
      name: "沐雪系列",
      memberKind: "creature",
      memberIds: [1],
      completionRewards: [amount(8, 15)],
    },
    { ...fruit, id: 11, name: "温泉水", position: "river", positionName: "河流", source: "wonder" },
    {
      ...fruit,
      id: 12,
      name: "云",
      position: "sky",
      positionName: "天空",
      source: "neighbor",
      neighborId: 2,
    },
    { ...fruit, id: 13, name: "星座", position: "sky", positionName: "天空", source: "tree" },
  );
  catalog.rewardDisplays.push({
    id: 19,
    name: "称号",
    kind: "title",
    description: null,
    image: null,
  });
  catalog.categoryRewards.push({
    id: 22,
    category: "aquatic",
    threshold: 100,
    rewards: [amount(8, 5)],
  });
  const row = { rank: 1, requiresPass: false, cost: amount(6), repeatCost: null };
  database.neighbors[0]!.keepsakes = [{ ...row, id: 21, cost: amount(5), reward: amount(4) }];
  database.neighbors[1]!.keepsakes = [
    { ...row, id: 31, reward: amount(12) },
    {
      ...row,
      id: 32,
      requiresPass: true,
      cost: amount(6, 0),
      repeatCost: amount(6, 5),
      reward: amount(3),
    },
    { ...row, id: 33, rank: 2, requiresPass: true, cost: amount(6, 13), reward: amount(7) },
  ];
  dataset.starsea.regions.push({
    id: 20,
    name: "星海",
    galaxyName: "禾夏",
    map: null,
    unlockTip: null,
    stationImage: null,
    explorationIsletIds: [],
    creatureSpawns: [],
    encounters: [],
  });
  const season: ThemeSeason = {
    id: 1,
    name: "沐雪季",
    subtitle: "冬日得闲时",
    eventId: 40001,
    regionId: 20,
    image: { assetId: "star", variant: "illustration" },
    markImage: { assetId: "item", variant: "icon" },
    calendar: null,
    entryQuest: null,
    storyQuest: null,
    postSeasonInvitation: null,
    limitedTitleIds: [],
    creatureIds: [1],
    collectionIds: [10],
    neighborIds: [2],
    currencyItemId: 6,
    bellItemId: 7,
    endReturnItemId: 9,
    volumes: [],
    wonderKeepsakes: [{ id: 41, cost: amount(7), reward: amount(11) }],
    passDescription: "季卡",
    wonderPassRewards: [amount(19), amount(6, 30)],
    dailyPassRewards: [amount(6)],
    milestones: [
      { id: 1, threshold: 5, rewards: [amount(8, 5)] },
      { id: 2, threshold: 15, rewards: [amount(8, 10)] },
    ],
  };
  dataset.themeSeasons.push(season);
  return { dataset, season, mapping };
}

function project() {
  const { dataset, mapping } = fixture();
  const seasons = indexSeasons(dataset, createImageResolver(mapping));
  const index = createOmnidexIndex(dataset.catalog, mapping, dataset.gameplayTags, {
    seasons: seasons.entries,
  });
  const rewards = indexRewards(dataset, index, seasons, new Map());
  return { index, rewards, dataset, seasons, season: rewards.seasons.seasons[0]! };
}

test("奇季总览使用主界面图标，物品、友邻和星海区域共用季标", () => {
  const { dataset, index, season, seasons } = project();
  const source = dataset.themeSeasons[0]!;
  const mark = index.image(source.markImage);
  expect(mark).toBeTruthy();
  expect(season.image).toBe(index.image(source.image));
  expect(season.image).not.toBe(mark);
  expect(index.byId.get(3)?.themeSeasons?.[0]?.image).toBe(mark);
  expect(seasons.neighbors.get(2)?.[0]?.image).toBe(mark);
  expect(seasons.regions.get(20)?.[0]?.image).toBe(mark);
});

test("物品按直接关系去重，通用物品、同区域生物和日常赠礼不随奇季标记", () => {
  const { index, season } = project();
  const data = restoreOmnidexBrowse(projectOmnidexBrowse(index, new Map()));
  const result = queryOmnidex(
    data,
    omnidexSearchSchema.parse({ themeSeasons: ["1", "1", "2", 1, "01"] }),
  );
  expect(result.query.themeSeasons).toEqual(["1"]);
  expect(result.rows.map((item) => item.id)).toEqual([1, 3, 6, 11, 12]);
  expect(season.groups.reduce((total, group) => total + group.count, 0)).toBe(result.total);
  expect(season.collections[0]).toMatchObject({
    id: 10,
    memberCount: 1,
    rewards: [{ quantity: 15 }],
  });
  expect(markLink(index.byId.get(3)!.themeSeasons![0]!)).toEqual({
    label: "沐雪季 · 友邻纪念礼",
    destination: {
      to: "/seasons",
      search: { view: "keepsakes", neighbor: 2, season: 1 },
      hash: "keepsake-32",
    },
  });
  expect(markLink(index.byId.get(6)!.themeSeasons![0]!)).toEqual({
    label: "沐雪季",
    destination: seasonLocation(1),
  });
  expect(index.byId.get(7)?.themeSeasons).toBeUndefined();
});

test("季标直达本季唯一的奇遇纪念礼或收集档位，跨来源冲突回到概览", () => {
  const { index, season } = project();
  const gift = season.wonderKeepsakes[0]!;
  const wonder = index.byId.get(11)!.themeSeasons![0]!;
  const furniture = index.byId.get(3)!.themeSeasons![0]!;
  const navigation = seasonNavigation([season]);
  expect(markLink(wonder, 11, navigation)).toEqual({
    label: "沐雪季 · 奇遇纪念礼",
    destination: { ...seasonLocation(1, "keepsakes"), hash: "wonder-41" },
  });
  const milestone = { id: 21, threshold: 48, rewards: [gift.reward] };
  const other = { ...season, id: 2, wonderKeepsakes: [], milestones: [milestone] };
  const mixed = {
    ...season,
    milestones: [
      milestone,
      {
        ...milestone,
        id: 22,
        rewards: [season.neighbors[0]!.keepsakes[1]!.reward],
      },
    ],
  };
  const multiple = seasonNavigation([mixed, other]);
  const overview = { label: "沐雪季", destination: seasonLocation(1) };
  expect(markLink(wonder, 11, multiple)).toEqual(overview);
  expect(markLink(furniture, 3, multiple)).toEqual(overview);
  expect(markLink({ ...wonder, id: 2 }, 11, multiple)).toEqual({
    label: "沐雪季 · 收集奖励",
    destination: { ...seasonLocation(2, "rewards"), hash: "milestone-21" },
  });
});

test("纪念礼按货币分档，季卡赠品沿用普通首价，季卡独立档和再次兑换各自计价", () => {
  const { rewards } = project();
  const ordinary = rewards.byNeighbor.get(1)!.keepsakes[0]!;
  const seasonal = rewards.byNeighbor.get(2)!.keepsakes;
  const groups = keepsakeTiers([...seasonal].reverse().concat(ordinary));
  expect(groups).toMatchObject([
    {
      currency: { id: 6 },
      hasPass: true,
      tiers: [
        {
          rank: 1,
          first: { quantity: 1 },
          standard: { id: 31 },
          pass: { id: 32, cost: { quantity: 0 }, repeatCost: { quantity: 5 } },
        },
        { rank: 2, first: { quantity: 13 }, pass: { id: 33 } },
      ],
    },
    { currency: { id: 5 }, hasPass: false, tiers: [{ rank: 1, standard: { id: 21 } }] },
  ]);
  expect(groups[0]!.tiers[1]!.standard).toBeUndefined();
});

test("奇遇纪念礼的单价和星铃来源分别合并，缺档或奖励不同的友邻单独列出", () => {
  const { season } = project();
  const gift = season.wonderKeepsakes[0]!;
  const neighbor = season.neighbors[0]!;
  const bell = neighbor.keepsakes.find(({ reward }) => reward.item.id === gift.cost.item.id)!;
  const otherBell = { ...bell, id: 43 };
  const other = { ...neighbor, id: 3, keepsakes: [otherBell] };
  const neighbors = [neighbor, other];
  const wonderKeepsakes = [gift, { ...gift, id: 42, cost: { ...gift.cost, quantity: 2 } }];
  expect(wonderExchange({ neighbors, wonderKeepsakes: [] })).toBeUndefined();
  expect(wonderExchange({ neighbors, wonderKeepsakes: [gift, { ...gift, id: 42 }] })).toMatchObject(
    {
      unitCost: gift.cost,
      sharedSource: bell,
    },
  );
  expect(wonderExchange({ neighbors, wonderKeepsakes })).toMatchObject({
    unitCost: undefined,
    sharedSource: { rank: 2, requiresPass: true, reward: { quantity: 1 } },
  });
  for (const keepsakes of [
    [],
    [{ ...otherBell, rank: 3 }],
    [{ ...otherBell, requiresPass: false }],
    [{ ...otherBell, reward: { ...bell.reward, quantity: 2 } }],
  ]) {
    const exchange = wonderExchange({
      neighbors: [neighbor, { ...other, keepsakes }],
      wonderKeepsakes: [gift],
    });
    expect(exchange?.unitCost).toEqual(gift.cost);
    expect(exchange?.sharedSource).toBeUndefined();
    expect(exchange?.sources.map(({ row }) => row)).toEqual([bell, ...keepsakes]);
  }
});

test("友邻对比按档位和普通、季卡分别匹配，只列出不同的奖品和数量", () => {
  const neighbor = project().season.neighbors[0]!;
  const [standard, pass, last] = neighbor.keepsakes;
  const copy = neighbor.keepsakes.map((entry) => ({ ...entry, id: entry.id + 100 })).reverse();
  expect(keepsakeDifferences([neighbor])).toEqual([]);
  expect(keepsakeDifferences([neighbor, { keepsakes: copy }])).toEqual([]);
  const other = {
    keepsakes: [
      { ...standard!, reward: { ...standard!.reward, quantity: 2 } },
      { ...pass!, reward: last!.reward },
      last!,
    ],
  };
  const differences = keepsakeDifferences([neighbor, other]);
  expect(differences).toMatchObject([
    { rank: 1, slot: "standard", commonPrice: { first: standard!.cost } },
    { rank: 1, slot: "pass", commonPrice: { first: standard!.cost, repeat: pass!.repeatCost } },
  ]);
});

test("缺档、首次和再兑消耗不同、季卡礼另行计价时按友邻保留价格", () => {
  const neighbor = project().season.neighbors[0]!;
  const [standard, pass] = neighbor.keepsakes;
  const other = {
    keepsakes: [
      { ...standard!, cost: { ...standard!.cost, quantity: 2 } },
      { ...pass!, repeatCost: null },
    ],
  };
  const rows = keepsakeDifferences([other, neighbor]);
  expect(rows.map(({ rank, slot }) => [rank, slot])).toEqual([
    [1, "standard"],
    [1, "pass"],
    [2, "pass"],
  ]);
  expect(rows.every((row) => !row.commonPrice)).toBe(true);
  expect(rows[1]!.offers[0]).toMatchObject({ first: { quantity: 2 }, repeat: null });
  expect(rows[2]!.offers[0]).toBeUndefined();
  expect(rows[2]!.offers[1]?.first.quantity).toBe(13);
  for (const changed of [{ repeatCost: null }, { cost: standard!.cost }]) {
    const keepsakes = neighbor.keepsakes.map((row) =>
      row === pass ? { ...row, ...changed } : row,
    );
    expect(keepsakeDifferences([neighbor, { keepsakes }])).toMatchObject([
      { rank: 1, slot: "pass", commonPrice: undefined },
    ]);
  }
});

test("仅在系列成员数量和全部集齐奖励一致时合并说明", () => {
  const { season } = project();
  const collection = season.collections[0]!;
  const other = { ...collection, id: 20 };
  expect(sharedCompletion([])).toBeUndefined();
  expect(sharedCompletion([collection, other])).toBe(collection);
  for (const changed of [
    { memberCount: 2 },
    { rewards: [] },
    { rewards: [{ ...collection.rewards[0]!, quantity: 10 }] },
    { rewards: [{ item: season.currency, quantity: 15 }] },
  ]) {
    expect(sharedCompletion([collection, { ...other, ...changed }])).toBeUndefined();
  }
});

test("同一奖品有多个兑换档位时保留所有来源，分季定位", () => {
  const { dataset, mapping, season } = fixture();
  const rows = dataset.neighbors.neighbors[1]!.keepsakes;
  rows.push({ ...rows[1]!, rank: 3, id: 34, cost: { itemId: 6, quantity: 8 } });
  dataset.themeSeasons.push({
    ...season,
    id: 2,
    eventId: 40002,
    name: "另一季",
    neighborIds: [],
    currencyItemId: 5,
  });
  const seasons = indexSeasons(dataset, createImageResolver(mapping));
  expect(seasons.entries.get(1)?.map((mark) => mark.id)).toEqual([1, 2]);
  expect(markLink(seasons.entries.get(3)![0]!).destination).toEqual(seasonLocation(1));
  const index = createOmnidexIndex(dataset.catalog, mapping, dataset.gameplayTags, {
    seasons: seasons.entries,
  });
  const rewards = indexRewards(dataset, index, seasons, new Map());
  expect(rewards.byEntry.get(3)?.keepsakes?.map(({ row }) => row.id)).toEqual([32, 34]);
});

test("奖励、兑换消耗、称号与季末返还各自保留跳转依据", () => {
  const { rewards, season } = project();
  const entries = rewards.byEntry;
  expect(entries.get(3)?.keepsakes?.[0]?.row).toMatchObject({
    requiresPass: true,
    cost: { quantity: 0 },
    repeatCost: { quantity: 5 },
  });
  expect(entries.get(6)?.payments).toHaveLength(3);
  expect(entries.get(6)?.passes?.map((row) => row.quantity)).toEqual([1, 30]);
  expect(entries.get(7)?.keepsakes?.[0]?.row.id).toBe(33);
  expect(entries.get(7)?.wonderPayments?.[0]?.row.reward.item.id).toBe(11);
  expect(entries.get(11)?.wonder?.[0]?.row.cost.item.id).toBe(7);
  expect(entries.get(9)?.returnsFrom?.[0]?.currency.id).toBe(6);
  expect(rewards.seasons.ordinaryCurrencies.map((item) => item.id)).toEqual([5]);
  expect(entries.get(8)?.milestones?.map((row) => row.tier.threshold)).toEqual([5, 15]);
  expect(entries.get(8)?.collections?.[0]?.item.id).toBe(10);
  expect(entries.get(8)?.categories?.[0]?.threshold).toBe(100);
  expect(season.wonderPassRewards[0]?.item.browsable).toBe(false);
  expect(entries.has(19)).toBe(false);
});

test("具体来源只替换对应的获取提示，保留制作方式及缺少兑换关系时的果实说明", () => {
  const { index, dataset, rewards } = project();
  const construction = projectConstruction(dataset.construction, index);
  const data = createOmnidexDetailData(index, dataset.hairDyeing, construction);
  const box = buildOmnidexDetailDocument(data, 4, dataset);
  const reward = { sourceId: 163, label: "万象收藏奖励" };
  const crafting = { sourceId: 150, label: "手工图桌制作" };
  box.entry.acquisitionHints = [reward, crafting];
  expect(acquisitionHints(box, 1)).toEqual([crafting]);
  expect(acquisitionHints(box, 0)).toEqual([reward, crafting]);
  box.entry.acquisitionHints = [reward, { ...crafting, label: reward.label }];
  expect(acquisitionHints(box, 1)).toEqual([{ ...crafting, label: reward.label }]);
  for (const id of [11, 12]) {
    const fruit = buildOmnidexDetailDocument(data, id, dataset, rewards.byEntry.get(id));
    fruit.entry.acquisitionHints = [
      id === 11
        ? { sourceId: 195, label: "星铃兑换奇遇纪念礼获得" }
        : { sourceId: 192, label: "友邻纪念礼获得" },
    ];
    expect(acquisitionHints(fruit, 0)).toEqual([]);
    expect(acquisitionHints({ ...fruit, rewards: undefined }, 0)).toEqual([{ label: "果实来源" }]);
    fruit.entry.acquisitionHints.push(crafting);
    expect(acquisitionHints(fruit, 0)).toEqual([crafting]);
  }
});

test("礼券的收集来源与奖品筛选一致，按物品区分同名奖品并保留同档其他奖励", () => {
  const { rewards, season } = project();
  const summary = collectionSources(rewards.byEntry.get(8)!, 8);
  expect(summary).toEqual({
    completions: { count: 1, min: 15, max: 15 },
    quantities: { count: 3, min: 5, max: 10 },
    total: 4,
  });
  const data = rewards.rewards;
  const collection = data.collections[0]!;
  const other = { item: { ...collection.rewards[0]!.item, id: 20 }, quantity: 100 };
  data.collections.push({ ...collection, id: 30, rewards: [other] });
  data.categories.push({ ...data.categories[0]!, id: 31, rewards: [other] });
  season.milestones[0]!.rewards.push(other);
  const query = omnidexSearchSchema.parse(rewardItemLocation("collections", 8).search);
  expect(queryRewards(data, query).collections.map(({ id }) => id)).toEqual([10]);
  const quantities = omnidexTabSearch("categories", query);
  expect(quantities.rewardIds).toEqual(["8"]);
  const result = queryRewards(data, quantities, [season]);
  expect(result.total).toBe(summary.quantities!.count);
  expect(result.sections[1]!.tiers[0]!.rewards).toContain(other);
  expect(omnidexTabSearch("items", quantities).rewardIds).toEqual([]);
});

test("只合并档位、季卡要求、奖品数量和两次消耗均一致的友邻纪念礼", () => {
  const { rewards } = project();
  const exchange = rewards.byEntry.get(3)!.keepsakes![0]!;
  const { row, neighbor } = exchange;
  const rows = [
    row,
    { ...row, id: 34 },
    { ...row, id: 35, cost: { ...row.cost, quantity: 1 } },
    { ...row, id: 36, cost: { ...row.cost, item: { ...row.cost.item, id: 5 } } },
    { ...row, id: 37, repeatCost: null },
    { ...row, id: 38, reward: { ...row.reward, quantity: 2 } },
    { ...row, id: 39, requiresPass: false },
    { ...row, id: 40, rank: 2 },
  ];
  const groups = groupKeepsakeSources(
    rows.map((item) => ({
      row: item,
      neighbor: { ...neighbor, id: item.id },
    })),
  );
  expect(groups).toHaveLength(7);
  expect(
    groups.find(({ sources }) => sources.length > 1)?.sources.map(({ row }) => row.id),
  ).toEqual([32, 34]);
  expect(groups[0]!.row.id).toBe(36);
});

test("按集合成员、奖品和门槛找奖励，切换范围清除旧视图的条件", () => {
  const { rewards } = project();
  for (const q of ["沐雪系列", "白金龟", "万象礼券"]) {
    const query = omnidexSearchSchema.parse({
      view: "rewards",
      q,
      themeSeasons: ["1"],
      kinds: ["clothing"],
    });
    expect(query.kinds).toEqual([]);
    const result = queryRewards(rewards.rewards, query);
    expect(result.collections.map((c) => c.id)).toEqual([10]);
    expect(result.collections[0]?.matchingMembers.map((item) => item.name)).toEqual(
      q === "白金龟" ? ["白金龟"] : [],
    );
  }
  const query = omnidexSearchSchema.parse({
    view: "rewards",
    scope: "categories",
    themeSeasons: ["1"],
    memberKinds: ["creature"],
    q: "100",
  });
  expect(query).toMatchObject({ memberKinds: [], themeSeasons: [] });
  expect(queryRewards(rewards.rewards, query).sections).toMatchObject([
    { value: "aquatic", tiers: [{ id: 22 }] },
  ]);
});

test("集合和成员同名时只展示集合，单独命中成员时保留成员入口", () => {
  const { rewards } = project();
  const collection = rewards.rewards.collections[0]!;
  const data = { ...rewards.rewards, collections: [{ ...collection, name: "白金龟系列" }] };
  const search = omnidexSearchSchema.parse({ view: "rewards", q: "白金龟" });
  expect(queryRewards(data, search).collections).toMatchObject([{ id: 10, matchingMembers: [] }]);
  expect(queryRewards(rewards.rewards, search).collections).toMatchObject([
    { id: 10, matchingMembers: [{ id: 1 }] },
  ]);
});

test("数量奖励按各季独立分组，纯数字仅匹配完整门槛，筛选按档计数", () => {
  const { rewards, season } = project();
  const seasons = [season, { ...season, id: 2, name: "另一季" }];
  const search = (q: string, categories: string[] = []) =>
    queryRewards(
      rewards.rewards,
      omnidexSearchSchema.parse({ view: "rewards", scope: "categories", q, categories }),
      seasons,
    );
  expect(search("万象礼券").total).toBe(5);
  expect(search("沐雪季").total).toBe(2);
  expect(search("1").total).toBe(0);
  expect(search(" ５ ").sections).toMatchObject([
    { value: "season-1", tiers: [{ threshold: 5 }] },
    { value: "season-2", tiers: [{ threshold: 5 }] },
  ]);
  const selection = search("", ["season-2", "aquatic", "season-99"]);
  expect(selection.query.categories).toEqual(["season-2", "aquatic"]);
  expect(selection.sections.map((section) => section.value)).toEqual(["aquatic", "season-2"]);
  expect(selection.groups[0]?.options.find(({ value }) => value === "season-1")?.count).toBe(2);
  expect(selection.total).toBe(3);
  expect(search("沐雪季", ["aquatic"]).total).toBe(0);
});

test("当季限定只接受本季收集档位中的称号，排除同档普通奖品、季卡称号和重复标记", () => {
  const { dataset, season } = fixture();
  const title = season.wonderPassRewards[0]!;
  const tier = season.milestones[0]!;
  const issues = () =>
    validateDataset(dataset).filter(({ path }) => path.includes("limitedTitleIds"));
  season.limitedTitleIds = [title.itemId];
  expect(issues()).toHaveLength(1);
  tier.rewards.push(title);
  expect(issues()).toHaveLength(0);
  season.limitedTitleIds.push(tier.rewards[0]!.itemId, title.itemId);
  expect(issues()).toHaveLength(2);
});

test("称号类型或名称命中时保留同档全部奖品和限定范围，整档只计一次", () => {
  const { rewards, season } = project();
  const tier = season.milestones[0]!;
  season.limitedTitleIds = [19, 20];
  tier.rewards.push(
    {
      item: { ...season.wonderPassRewards[0]!.item, name: "探索者", displayKind: "titleSuffix" },
      quantity: 1,
    },
    {
      item: {
        ...season.wonderPassRewards[0]!.item,
        id: 20,
        name: "Снегостойк{M#ий}{F#ая}{N#ое}{PL#ие}",
        displayKind: "titlePrefix",
      },
      quantity: 1,
    },
  );
  for (const q of ["称号后缀", "探索者", "Снегостойкое", "Снегостойкие"]) {
    const query = omnidexSearchSchema.parse({ view: "rewards", scope: "categories", q });
    const result = queryRewards(rewards.rewards, query, [season]);
    expect(result.total).toBe(1);
    expect(result.sections[0]?.tiers).toEqual([tier]);
    expect(result.sections[0]?.season?.limitedTitleIds).toEqual([19, 20]);
  }
});

test("果实叠加位置、来源和奇季，合法的零结果保留选择", () => {
  const { dataset, index } = project();
  const data = projectConstruction(dataset.construction, index);
  const search = constructionSearch.parse({
    view: "lucaFruits",
    themeSeasons: ["1"],
    positions: ["sky"],
  });
  expect(queryFruits(data.lucaFruits, search).rows.map((item) => item.id)).toEqual([12]);
  const neighbors = { 2: { name: "绵朵莉", aliases: ["咪朵"], avatar: null } };
  for (const q of ["绵朵莉", "咪朵", "天空", "友邻纪念礼"]) {
    expect(queryFruits(data.lucaFruits, { ...search, q }, neighbors).rows).toMatchObject([
      { id: 12, neighbor: { name: "绵朵莉" } },
    ]);
  }
  const empty = queryFruits(data.lucaFruits, { ...search, sources: ["wonder", "galaxy"] });
  expect(empty.total).toBe(0);
  expect(empty.query).toMatchObject({
    sources: ["wonder"],
    themeSeasons: ["1"],
    positions: ["sky"],
  });
  expect(constructionSearch.parse({ ...empty.query, view: "roads" })).toMatchObject({
    sources: [],
    themeSeasons: [],
    positions: [],
  });
});

const cn = { guide: "https://example.cn/guide", pass: "https://example.cn/pass" };
const global = { guide: "https://example.org/guide", pass: "https://example.org/pass" };
const period = {
  server: "cn" as const,
  startsAt: "2026-12-11T06:00:00+08:00",
  endsAt: "2027-02-22T05:59:59+08:00",
  purchaseEndsAt: "2027-02-22T02:59:59+08:00",
  passEndsAt: "2027-02-22T05:59:59+08:00",
};

test("奇季按区服的整秒边界切换状态，优先显式选择，再按活动时间回退", () => {
  const season = seasonOnServer(project().season, "cn");
  const dated = seasonOnServer(
    {
      ...season,
      id: 5,
      calendar: { cn, periods: [period] },
    },
    "cn",
  );
  const future = seasonOnServer(
    {
      ...season,
      id: 9,
      calendar: {
        cn,
        periods: [
          {
            server: "cn",
            startsAt: "2027-03-01T06:00:00+08:00",
            endsAt: "2027-04-01T05:59:59+08:00",
            purchaseEndsAt: "2027-04-01T02:59:59+08:00",
            passEndsAt: "2027-04-01T05:59:59+08:00",
          },
        ],
      },
    },
    "cn",
  );
  const seasons = [season, dated, future];
  const start = Date.parse("2026-12-10T22:00:00Z");
  const close = Date.parse("2027-02-21T22:00:00Z");
  const next = Date.parse(future.period!.startsAt);
  expect(seasonStatus(period, start - 1)).toBe("upcoming");
  expect(seasonStatus(period, start)).toBe("active");
  expect(seasonStatus(period, close - 1)).toBe("active");
  expect(seasonStatus(period, close)).toBe("ended");
  const periods = regionPeriods("cn", seasonNavigation(seasons));
  const region = { themeSeasons: [dated] };
  const ended = endedSeasons(periods, close);
  expect(regionSeasonEnded(region, endedSeasons(periods, close - 1))).toBe(false);
  expect(regionSeasonEnded(region, ended)).toBe(true);
  expect(regionSeasonEnded({ themeSeasons: [dated, future] }, ended)).toBe(false);
  expect(regionSeasonEnded({ themeSeasons: [dated, season] }, ended)).toBe(false);
  expect(regionSeasonEnded({}, ended)).toBe(false);
  expect(seasonsByDate(seasons).map(({ id }) => id)).toEqual([9, 5, 1]);
  expect(selectSeason(seasons, 999, start - 1)).toBe(dated);
  expect(selectSeason(seasons, null, start)).toBe(dated);
  expect(selectSeason(seasons, null, close)).toBe(dated);
  expect(selectSeason(seasons, null, next)).toBe(future);
  expect(selectSeason(seasons, null, Date.parse("2027-05-01"))).toBe(future);
  expect(selectSeason(seasons, 5, next)).toBe(dated);
  expect(selectSeason(seasons, 9, start)).toBe(future);
  expect(selectSeason(seasons, 1, start)).toBe(season);
  expect(selectSeason([season, { ...season, id: 2 }], null, start)?.id).toBe(2);
  expect(selectSeason([], null, start)).toBeUndefined();
});

test("切换区服同步切换活动、公告和邂逅状态，未公布日期时仍能查阅资料", () => {
  const america = {
    server: "america" as const,
    startsAt: "2026-12-11T06:00:00-05:00",
    endsAt: "2027-02-22T05:59:59-05:00",
    purchaseEndsAt: "2027-02-22T02:59:59-05:00",
    passEndsAt: "2027-02-22T05:59:59-05:00",
  };
  const season = { ...project().season, calendar: { cn, global, periods: [period, america] } };
  const index = seasonNavigation([season]);
  const now = Date.parse("2027-02-22T00:00:00Z");
  const region = { themeSeasons: [season] };
  for (const [server, status, sources] of [
    ["cn", "ended", cn],
    ["america", "active", global],
    ["europe", undefined, undefined],
  ] as const) {
    const local = seasonOnServer(season, server);
    expect(local.announcements).toEqual(sources);
    expect(local.period && seasonStatus(local.period, now)).toBe(status);
    expect(selectSeason([local], null, now)?.neighbors).toEqual(season.neighbors);
    const ended = endedSeasons(regionPeriods(server, index), now);
    expect(regionSeasonEnded(region, ended)).toBe(status === "ended");
  }
});

test("切换奇季重置友邻、对比和章节，直接访问只读取当前页签的定位", () => {
  for (const view of ["story", "keepsakes", "rewards", "overview"] as const) {
    expect(seasonViewSearch(2, view)).toEqual({
      season: 2,
      view,
      chapter: null,
      neighbor: null,
      compare: false,
    });
  }
  const direct = { season: 1, chapter: 12, neighbor: 2, compare: true };
  expect(seasonsSearch.parse({ ...direct, view: "keepsakes" })).toEqual({
    ...direct,
    view: "keepsakes",
    chapter: null,
  });
  expect(seasonsSearch.parse({ ...direct, view: "story" })).toEqual({
    season: 1,
    view: "story",
    chapter: 12,
    neighbor: null,
    compare: false,
  });
  expect(seasonsSearch.parse({ season: 0, view: "bad", chapter: 12 })).toEqual({
    season: null,
    view: "overview",
    chapter: null,
    neighbor: null,
    compare: false,
  });
});
