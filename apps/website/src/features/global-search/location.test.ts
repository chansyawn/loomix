import { createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { searchLocation } from "./location";
import { guideTargets } from "./guide-targets";
import { findResults, prepareSearch, prepareTargets } from "./search";
import { seasonTargets } from "./season-targets";

function from(href: string) {
  const history = createMemoryHistory({ initialEntries: [href] });
  return createRouter({ history, routeTree: createRootRoute() }).parseLocation(history.location);
}

test("搜索地图、手册和玩法可以从其他阅读位置直接进入对应页面", () => {
  const origin = from("/handbook?view=guide&page=15&q=镐斧");
  const rows = prepareSearch([]);
  for (const term of ["星海", "星海地图"]) {
    const first = findResults(rows, term, "all")[0]!;
    expect(first.scope).toBe("starsea");
    expect(searchLocation(first.target, origin)).toEqual({ to: "/starsea", search: {} });
  }
  for (const [term, search] of [
    ["谷地手册", { view: "activities" }],
    ["玩法速查", { view: "activities" }],
    ["生活指南", { view: "guide" }],
    ["游戏指南", { view: "guide" }],
    ["专属能力", { activity: "abilities" }],
    ["敲矿", { activity: "mining" }],
    ["砍树", { activity: "felling" }],
    ["土包", { activity: "digging" }],
    ["铲子", { activity: "digging" }],
    ["友邻小游戏", { activity: "hangouts" }],
  ] as const) {
    const first = findResults(rows, term, "all")[0]!;
    expect(first.scope).toBe("handbook");
    expect(searchLocation(first.target, origin)).toEqual({ to: "/handbook", search });
  }
  const tools = findResults(rows, "镐斧", "handbook");
  expect(new Set(tools.map(({ target }) => target.id))).toEqual(new Set(["felling", "mining"]));
  expect(findResults(rows, "生活指南", "starsea")).toEqual([]);
});

test("同篇同名分页只显示一次，其他篇目用摘要区分，设备独有的标题直达对应操作说明", () => {
  function content(title: string, text: string) {
    return { title, body: [{ text }], image: null, video: null };
  }
  const base = { categoryId: 1, groupId: 2, page: 1, touch: null };
  const guide = {
    introductions: [],
    categories: [],
    pages: [
      { ...base, id: 13, keyboard: content("如何用镐斧？", "砍树") },
      { ...base, id: 15, page: 2, keyboard: content("如何用镐斧？", "敲矿") },
      {
        ...base,
        id: 17,
        page: 3,
        keyboard: content("键鼠操作", "单击"),
        touch: content("触屏操作", "点按"),
      },
      { ...base, id: 23, groupId: 3, keyboard: content("如何用镐斧？", "保养") },
    ],
  };
  const titles = prepareTargets(guideTargets(guide, "touch", "镐斧"));
  expect(findResults(titles, "镐斧", "handbook").map(({ target }) => target)).toMatchObject([
    { id: 13, excerpt: "砍树" },
    { id: 23, excerpt: "保养" },
  ]);
  for (const [device, term, input] of [
    ["keyboard", "触屏", "touch"],
    ["touch", "键鼠", "keyboard"],
    ["touch", "操作", "touch"],
  ] as const) {
    const rows = prepareTargets(guideTargets(guide, device, term));
    const result = findResults(rows, term, "all")[0]!;
    expect(searchLocation(result.target, from("/"))).toEqual({
      to: "/handbook",
      search: { view: "guide", page: 17, input },
    });
  }
});

test("奇季搜索按季和卷区分同名章节，季卡自动定位说明，缺少内容的页签不生成入口", () => {
  const origin = from("/starsea");
  const chapter = { id: 21, name: "空青矿谷的礼物", summary: "故事", cover: "cover.webp" };
  const season = {
    id: 1,
    name: "沐雪季",
    image: null,
    passDescription: "说明",
    volumes: [{ id: 2, name: "下卷", summary: "故事", chapters: [chapter] }],
    neighbors: [],
    wonderKeepsakes: [],
    dailyPassRewards: [],
    wonderPassRewards: [],
    milestones: [],
    collections: [],
  };
  const rows = prepareTargets(
    [season, { ...season, id: 2, name: "另一季" }].flatMap(seasonTargets),
  );
  const matches = findResults(rows, "kqkg", "all");
  expect(matches.map(({ label }) => label)).toEqual(["沐雪季 · 下卷", "另一季 · 下卷"]);
  expect(new Set(matches.map(({ key }) => key)).size).toBe(2);
  expect(searchLocation(matches[1]!.target, origin)).toEqual({
    to: "/seasons",
    search: { season: 2, view: "story", chapter: 21 },
    hash: "chapter",
  });
  expect(findResults(rows, "奇季故事", "seasons")[0]?.target.name).toBe("奇季故事");
  expect(findResults(rows, "纪念礼", "all")).toEqual([]);
  expect(findResults(rows, "奖励", "seasons")).toEqual([]);
  expect(findResults(rows, "空青矿谷", "omnidex")).toEqual([]);
  expect(searchLocation(findResults(rows, "旅行季卡", "all")[0]!.target, origin)).toMatchObject({
    search: { season: 1, view: "keepsakes" },
    hash: "passes",
  });
});

test("奇季收集奖励可按页签名打开，也可按章节名直达对应奖励", () => {
  const rows = prepareTargets(
    seasonTargets({
      id: 1,
      name: "沐雪季",
      image: null,
      volumes: [],
      passDescription: "",
      neighbors: [],
      wonderKeepsakes: [],
      dailyPassRewards: [],
      wonderPassRewards: [],
      milestones: [{ id: 21, threshold: 48, rewards: [] }],
      collections: [
        {
          id: 10,
          name: "沐雪系列",
          image: null,
          rarity: null,
          memberKind: "creature",
          memberCount: 1,
          members: [],
          rewards: [],
        },
      ],
    }),
  );
  const origin = from("/starsea");
  for (const [keyword, hash] of [
    ["收集奖励", undefined],
    ["数量奖励", "milestones"],
    ["集齐奖励", "series"],
  ] as const) {
    const results = findResults(rows, keyword, "all");
    expect(results).toHaveLength(1);
    expect(findResults(rows, keyword, "seasons")).toEqual(results);
    expect(searchLocation(results[0]!.target, origin)).toEqual({
      to: "/seasons",
      search: { season: 1, view: "rewards" },
      hash,
    });
  }
});

test("印花搜索定位所属组的单款，保留星球建设列表来源", () => {
  const origin = from("/construction?view=decalGroups");
  const target = {
    kind: "decal",
    id: 26,
    groupId: 1,
    name: "随秋之叶印花",
    unlockItemId: null,
  } as const;
  expect(searchLocation(target, origin)).toMatchObject({
    to: "/construction/$kind/$id",
    params: { kind: "decal-group", id: "1" },
    hash: "decal-26",
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
  expect(searchLocation({ ...target, unlockItemId: 100 }, origin)).toMatchObject({
    to: "/omnidex/$id",
    params: { id: "100" },
    hash: "decal-26",
  });
});

test("从友邻列表搜索跨详情保留来源", () => {
  const origin = from("/neighbors?q=Manna");
  expect(searchLocation({ kind: "neighbor", id: 1, name: "蛮蛮" }, origin)).toMatchObject({
    to: "/neighbors/$id",
    params: { id: "1" },
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
  expect(
    searchLocation({ kind: "item", itemKind: "furniture", id: 1, name: "桌子" }, origin),
  ).toMatchObject({
    to: "/omnidex/$id",
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
});

test("花卉系列和星海区域分别落到对应筛选", () => {
  const origin = from("/");
  expect(searchLocation({ kind: "flowerSeries", id: 42, name: "花卉" }, origin)).toEqual({
    to: "/flowers",
    search: { series: 42 },
  });
  expect(searchLocation({ kind: "region", id: 42, name: "星区" }, origin)).toEqual({
    to: "/starsea",
    search: { region: 42 },
  });
});

test.each([
  ["inspoCard", "inspo-cards"],
  ["cookingRecipeItem", "cooking-recipe-cards"],
  ["appearanceUnlockCard", "appearance-unlock-cards"],
] as const)("%s 搜索定位到目标物品的章节，并保留列表来源", (cardKind, hash) => {
  const origin = from("/omnidex?q=桌子");
  expect(
    searchLocation({ kind: "card", cardKind, id: 21, targetId: 42, name: "卡片" }, origin),
  ).toMatchObject({
    to: "/omnidex/$id",
    params: { id: "42" },
    hash,
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
});

test("房屋图纸跳转友邻房屋并保留图鉴来源", () => {
  const origin = from("/omnidex");
  expect(
    searchLocation({ kind: "blueprint", id: 21, neighborId: 42, name: "小屋图纸" }, origin),
  ).toMatchObject({
    to: "/neighbors/$id",
    params: { id: "42" },
    hash: "house",
    state: { listOrigin: { href: origin.href, index: 0 } },
  });
});

test("商店可通过全站搜索直达，已有同名对象时只在手册范围展示指南", () => {
  const rows = prepareSearch([]);
  const shops = findResults(rows, "商店", "all")[0]!;
  expect(shops.label).toBe("探索谷地");
  expect(searchLocation(shops.target, from("/"))).toEqual({ to: "/shops", search: {} });
  expect(findResults(rows, "商店", "tools")).toEqual([]);
  const entries = prepareTargets([
    { kind: "neighbor", id: 1011, name: "多杰朗" },
    { kind: "guidePage", id: 901, name: "多杰朗", input: "keyboard" },
  ]);
  expect(findResults(entries, "多杰朗", "all").map((row) => row.target.kind)).toEqual(["neighbor"]);
  expect(findResults(entries, "多杰朗", "handbook").map((row) => row.target.kind)).toEqual([
    "guidePage",
  ]);
});
