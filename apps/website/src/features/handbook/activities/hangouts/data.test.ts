import { expect, test } from "vite-plus/test";
import { emptyDataset } from "@loomix/schema/dataset";
import { createViewEncoder, decodeView } from "@loomix/schema/website-resources";
import {
  addFixtureRecords,
  fixtureContext,
  fixtureSource,
  imageIndexFixture,
  omnidexDetailFixture,
} from "@/features/omnidex/data/fixture";
import { buildOmnidexDetailDocument } from "@/features/omnidex/entry-detail/document";
import { findActivities } from "../model";
import { hangoutRewardLocation, treasureAnchor } from "./location";

function fixture() {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  const { catalog, gameplayTags } = dataset;
  const win = [{ itemId: 1, quantity: 1, weight: 10000 }];
  const draw = [{ itemId: 2, quantity: 50, weight: 10000 }];
  const lose = [
    { itemId: 3, quantity: 3, weight: 100 },
    { itemId: 4, quantity: 5, weight: 100 },
  ];
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      id: 1,
      name: "家具礼盒",
      kind: "utilityItem",
      giftBox: {
        kind: "random",
        rewards: [{ itemId: 5, quantity: 1, weight: 10 }],
        sources: [],
      },
    },
    { id: 2, name: "碎钱", kind: "utilityItem" },
    { id: 3, name: "铁矿石", kind: "material" },
    { id: 4, name: "碎石", kind: "material" },
    { id: 5, name: "家具", kind: "furniture" },
  );
  catalog.hangoutGames = [
    { id: 3, activity: "fish", win, draw, lose },
    { id: 4, activity: "treasure", reward: { itemId: 1, quantity: 1 } },
    { id: 5, activity: "insect", win, draw, lose: [...lose].reverse() },
    { id: 6, activity: "beach", win, draw, lose },
  ];
  const images = imageIndexFixture(catalog);
  const build = () => omnidexDetailFixture(catalog, images, gameplayTags);
  return { dataset, images, build };
}

test("相同比赛合并，挖宝独立，反查仅指向直接奖励且保留开盒关系", () => {
  const { dataset, images, build } = fixture();
  const data = build();
  const { rewards } = data.hangouts;
  const encode = createViewEncoder(images, "zh-CN");
  const path = "handbook/activities";
  expect(
    decodeView(encode(path, { gathering: [], hangouts: rewards, abilities: [] }), "zh-CN", path)
      .data,
  ).toMatchObject({ hangouts: rewards });
  const activities = ["fish", "insect", "beach"];
  expect(rewards.matches).toMatchObject([
    {
      activities,
      win: [{ id: 1, quantity: 1, probability: 1 }],
      draw: [{ id: 2, quantity: 50, probability: 1 }],
      lose: [
        { id: 3, quantity: 3, probability: 0.5 },
        { id: 4, quantity: 5, probability: 0.5 },
      ],
    },
  ]);
  expect(rewards.treasure).toMatchObject({ id: 1, quantity: 1 });
  expect(rewards.matches[0].uniformMaterialChance).toBe(0.5);
  const relations = (id: number) => buildOmnidexDetailDocument(data, id, dataset).itemRelations;
  expect(relations(1)?.hangoutSources).toEqual([
    { activities, outcome: "win", quantity: 1, probability: 1 },
    { outcome: "participate", quantity: 1 },
  ]);
  expect(relations(3)?.hangoutSources).toEqual([
    { activities, outcome: "lose", quantity: 3, probability: 0.5 },
  ]);
  expect(relations(5)?.hangoutSources).toBeUndefined();
  expect(relations(5)?.sourceGiftBoxes).toMatchObject([{ id: 1 }]);
});

test("搜索结果列出命中的实际玩法和赛果，按组定位且跳过没有配置的挖宝", () => {
  const { rewards } = fixture().build().hangouts;
  const search = (term: string) =>
    findActivities({ gathering: [], hangouts: rewards, abilities: [] }, term);
  expect(search("挖宝")).toMatchObject([
    { activity: "hangouts", caption: "参与挖宝", anchor: treasureAnchor },
  ]);
  expect(search("钓鱼")).toMatchObject([
    { caption: "钓鱼、捕虫、赶海", anchor: "hangout-fish-insect-beach" },
  ]);
  expect(search("失败")).toMatchObject([{ caption: "失败", anchor: "lose" }]);
  expect(search("家具礼盒")).toMatchObject([
    { activity: "hangouts", name: "家具礼盒", anchor: "win-1" },
  ]);
  expect(search("碎石")).toMatchObject([{ anchor: "lose-4" }]);
  rewards.matches = [];
  rewards.treasure = { ...rewards.treasure!, name: "挖宝礼盒" };
  expect(search("挖宝")).toMatchObject([{ anchor: treasureAnchor }]);
  expect(search("礼盒")).toMatchObject([{ name: "挖宝礼盒", anchor: treasureAnchor }]);
  rewards.treasure = null;
  expect(search("挖宝")).toEqual([]);
  expect(search("失败")).toEqual([]);
});

test("各比赛结果独立校验概率总和与等概率提示，挖宝直接发放礼盒", () => {
  const { images, build } = fixture();
  const { rewards } = build().hangouts;
  const path = "handbook/activities";
  const encode = createViewEncoder(images, "zh-CN");
  const decode = () =>
    decodeView(encode(path, { gathering: [], hangouts: rewards, abilities: [] }), "zh-CN", path);
  const match = rewards.matches[0]!;
  match.win[0]!.probability = 0.5;
  expect(decode).toThrow("奖励概率之和");
  match.win[0]!.probability = 1;
  match.uniformMaterialChance = 0.2;
  expect(decode).toThrow("材料概率");
  match.uniformMaterialChance = null;
  rewards.treasure!.probability = 0.25;
  expect(decode).toThrow("挖宝");
});

test("单个结果的数量或权重变化即拆分玩法，按各自总权重反查", () => {
  const { dataset, build } = fixture();
  const first = dataset.catalog.hangoutGames[0];
  if (first.activity !== "fish") throw new Error("缺少钓鱼比赛");
  first.lose = [{ ...first.lose[0], weight: 200 }, first.lose[1]];
  const { rewards, byReward } = build().hangouts;
  expect(rewards.matches.map(({ activities }) => activities)).toEqual([
    ["fish"],
    ["insect", "beach"],
  ]);
  expect(byReward.get(3)).toMatchObject([{ probability: 2 / 3 }, { probability: 0.5 }]);
  expect(byReward.get(3)?.map((source) => hangoutRewardLocation(source, 3).hash)).toEqual([
    "hangout-fish-lose-3",
    "hangout-insect-beach-lose-3",
  ]);
  expect(rewards.matches[0].uniformMaterialChance).toBeNull();
  first.lose[0] = { ...first.lose[0], weight: 100, quantity: 2 };
  expect(build().hangouts.byReward.get(3)).toMatchObject([{ quantity: 2 }, { quantity: 3 }]);
  first.lose[0].itemId = 99;
  expect(build).toThrow("缺少物品详情入口");
});
