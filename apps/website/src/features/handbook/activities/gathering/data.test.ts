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
import { itemLocation } from "@/features/omnidex/entry-location";
import { findActivities } from "../model";
import { previewGroups, previewRewards, selectGathering } from "./search";
import { groupLocation } from "./location";
import { gatheringCondition, gatheringTitle } from "./labels";

function fixture() {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  const { catalog, gameplayTags } = dataset;
  addFixtureRecords(
    catalog,
    gameplayTags,
    { id: 1, kind: "reference", name: "铁矿" },
    { id: 2, kind: "material", name: "铁矿石" },
    { id: 3, kind: "material", name: "陨星矿石" },
    {
      id: 4,
      kind: "inspoCard",
      name: "创想卡：木桌",
      craftingRecipe: { productItemId: 5, craftingMaterials: null },
    },
    { id: 5, kind: "furniture", name: "木桌" },
    {
      id: 6,
      kind: "plant",
      name: "银杏树",
      drops: [
        { itemId: 4, source: "felling" },
        { itemId: 8, source: "felling" },
      ],
    },
    { id: 7, kind: "material", name: "碎石" },
    { id: 8, kind: "material", name: "碎木" },
    { id: 9, kind: "reference", name: "其他矿点" },
    { id: 10, kind: "material", name: "流金石" },
  );
  const ore = { itemId: 3, quantity: 2, weight: 450 };
  catalog.gathering = [
    {
      id: "mining:1",
      activity: "mining",
      itemId: 1,
      gatherCount: 5,
      probabilityReference: "mineralSpecialDrop",
      rewards: [
        { itemId: 7, quantity: 1, weight: 75 },
        { itemId: 2, quantity: 1, weight: 24 },
        { itemId: 10, quantity: 1, weight: 1 },
      ],
    },
    {
      id: "felling:6",
      activity: "felling",
      itemId: 6,
      gatherCount: 3,
      probabilityReference: "inspoCardLimit",
      rewards: [
        { itemId: 4, quantity: 1, weight: 19 },
        { itemId: 8, quantity: 1, weight: 630 },
      ],
    },
    {
      id: "digging:19",
      activity: "digging",
      ruleId: 19,
      trigger: { kind: "lucaTreeLevel", level: 9 },
      rewards: [ore, { ...ore, quantity: 1 }, { itemId: 4, quantity: 1, weight: 110 }],
    },
    {
      id: "digging:22",
      activity: "digging",
      ruleId: 22,
      trigger: { kind: "meteorShowerPartyEnd", storyLevel: 23 },
      rewards: [ore],
    },
    {
      id: "mining:9",
      activity: "mining",
      itemId: 9,
      gatherCount: 1,
      rewards: [{ itemId: 7, quantity: 1, weight: null }],
    },
  ];
  const reward = [{ itemId: 2, quantity: 3, weight: 50 }];
  catalog.hangoutGames = [{ id: 7, activity: "fish", win: reward, draw: reward, lose: reward }];
  const images = imageIndexFixture(catalog);
  const data = omnidexDetailFixture(catalog, images, gameplayTags);
  const detail = (id: number) => buildOmnidexDetailDocument(data, id, dataset);
  return { gathering: data.gathering.groups, hangouts: data.hangouts.rewards, detail, images };
}

test("手册与物品反查使用同一份采集结果，规则独立计算，创想卡回到家具的卡片章节", () => {
  const { gathering, detail, images } = fixture();
  const path = "handbook/gathering";
  const encode = createViewEncoder(images, "zh-CN");
  expect(decodeView(encode(path, gathering), "zh-CN", path).data).toEqual(gathering);
  expect(gathering[0]).toMatchObject({
    gatherCount: 5,
    probabilityReference: "mineralSpecialDrop",
    rewards: [{ probability: 0.75 }, { probability: 0.24 }, { probability: 0.01 }],
  });
  expect(gathering[1]).toMatchObject({
    gatherCount: 3,
    probabilityReference: "inspoCardLimit",
    rewards: [{ probability: 19 / 649 }, { probability: 630 / 649 }],
  });
  expect(gathering[4].rewards[0].probability).toBeNull();
  expect(gathering[2].rewards).toMatchObject([
    { id: 3, quantity: 2, probability: 450 / 1010 },
    { id: 3, quantity: 1, probability: 450 / 1010 },
    { id: 4, probability: 110 / 1010 },
  ]);
  expect(gathering[3].rewards[0].probability).toBe(1);
  expect(detail(2).itemRelations?.gatheringSources).toEqual({ mining: [{ id: 1, name: "铁矿" }] });
  expect(detail(3).itemRelations?.gatheringSources).toEqual({ digging: true });
  expect(itemLocation(gathering[2].rewards[2])).toMatchObject({
    params: { id: "5" },
    hash: "inspo-cards",
  });
  expect(detail(5).cardDetails?.[4]?.gatheringSources).toEqual({ digging: true, felling: true });
  expect(detail(5).itemRelations?.gatheringSources).toBeUndefined();
});

test("采集预览按树种或产物匹配来源，完整表定位到选中的矿点、树木和土包", () => {
  const { gathering } = fixture();
  const [mine, tree, regular, party, otherMine] = gathering;
  expect(previewGroups(gathering, { tree: 6 })).toEqual([tree]);
  expect(previewGroups(gathering, { tree: mine.id })).toEqual([]);
  expect(previewGroups(gathering, { item: 7 })).toEqual([mine, otherMine]);
  expect(previewGroups(gathering, { item: 4 })).toEqual([tree, regular]);
  expect(previewGroups(gathering, { item: 3 })).toEqual([regular, party]);
  expect(previewRewards(otherMine, 7)[0].probability).toBeNull();
  expect(groupLocation(tree)).toMatchObject({ search: { activity: "felling", tree: 6 } });
  expect(groupLocation(otherMine)).toMatchObject({
    search: { activity: "mining" },
    hash: "mine-9",
  });
  expect(groupLocation(regular)).toMatchObject({
    search: { activity: "digging" },
    hash: "regular",
  });
  expect(groupLocation(party)).toMatchObject({ search: { activity: "digging" }, hash: "meteor" });
});

test("缩短奖励预览时保留目标产物的所有数量和整组概率", () => {
  const [mine, tree, regular] = fixture().gathering;
  const [two, one, card] = regular.rewards;
  const materials = mine.rewards.map((reward) => ({ ...reward, probability: 30 / 1010 }));
  const group = {
    ...regular,
    rewards: [{ ...card, probability: 20 / 1010 }, ...materials, two, one],
  };
  const original = [...group.rewards];
  const visible = previewRewards(group, 3);
  expect(visible).toEqual([two, one, materials[0], materials[1]]);
  expect(visible[0].probability).toBe(450 / 1010);
  expect(previewRewards(tree)).toEqual([tree.rewards[1], tree.rewards[0]]);
  expect(group.rewards).toEqual(original);
});

test("手册资料拒绝缺少概率或玩法不匹配的参考说明", () => {
  const { gathering, images } = fixture();
  const path = "handbook/gathering";
  const encode = createViewEncoder(images, "zh-CN");
  for (const [group, other] of [
    [4, 0],
    [0, 1],
  ]) {
    const invalid = {
      ...gathering[group],
      probabilityReference: gathering[other].probabilityReference,
    };
    expect(() => decodeView(encode(path, [invalid]), "zh-CN", path)).toThrow();
  }
});

test("采集视图按组检查单次抽取概率之和，允许浮点误差", () => {
  const { gathering, images } = fixture();
  const path = "handbook/gathering";
  const encode = createViewEncoder(images, "zh-CN");
  const group = gathering[0];
  const decode = (chances: (number | null)[]) =>
    decodeView(
      encode(path, [
        {
          ...group,
          rewards: chances.map((probability, index) => ({ ...group.rewards[index], probability })),
        },
      ]),
      "zh-CN",
      path,
    );
  expect(() => decode([0.7, 0.2, 0.1])).not.toThrow();
  expect(() => decode([0.75, null, 0.25])).toThrow("合计为 1");
  expect(() => decode([0.75, 0.24, 0.02])).toThrow("合计为 1");
});

test("按土包名称或任务名定位，区分等级解锁和结束聚会后当天的奖励", () => {
  const data = fixture();
  const [, , regular, party] = data.gathering;
  expect(gatheringTitle(regular)).toBe("常规土包");
  expect(gatheringCondition(regular)).toContain("9");
  expect(gatheringCondition(party)).toContain("23");
  expect(gatheringCondition(party)).toContain("观星露营地的流星雨聚会");
  for (const query of ["流星雨", "观星露营地"])
    expect(findActivities(data, query)).toEqual([
      { activity: "digging", name: "流星雨聚会土包", caption: "挖土包", anchor: "meteor" },
    ]);
});

test("跨玩法搜索同一奖励时各保留一次，同一土包物品的不同数量和规则均可定位", () => {
  const data = fixture();
  expect(findActivities(data, "铁矿石")).toMatchObject([
    { activity: "mining", name: "铁矿石", anchor: "drop-2" },
    { activity: "hangouts", name: "铁矿石", anchor: "hangout-fish-win-2" },
  ]);
  expect(findActivities(data, "银杏树")).toMatchObject([{ activity: "felling", tree: 6 }]);
  expect(findActivities(data, "木桌").map((result) => result.activity)).toEqual([
    "felling",
    "digging",
  ]);
  const results = findActivities(data, "陨星矿石");
  expect(results).toHaveLength(1);
  expect(selectGathering(data.gathering, results[0]).options.map((group) => group.id)).toEqual([
    19, 22,
  ]);
  expect(selectGathering(data.gathering, { activity: "felling", tree: 999 }).selected?.id).toBe(6);
});

test("从掉落物定位时保留同玩法的所有来源，重名树种与材料可区分", () => {
  const data = fixture();
  const tree = data.gathering[1];
  if (tree.activity !== "felling") throw new Error("缺少树种");
  const bamboo = {
    ...tree,
    id: 20,
    name: "竹子",
    rewards: [{ ...tree.rewards[0], id: 21, name: "竹子" }],
  };
  data.gathering.push(bamboo);
  const [source, reward] = findActivities(data, "竹子");
  expect(source).toMatchObject({ activity: "felling", tree: 20 });
  expect(reward).toMatchObject({ activity: "felling", anchor: "drop-21" });
  expect(source.caption).not.toBe(reward.caption);
  const result = selectGathering(data.gathering, reward);
  expect(result.selected).toBe(bamboo);
  expect(result.options).toEqual([tree, bamboo]);
  const [ore] = findActivities(data, "流金石");
  expect(selectGathering(data.gathering, ore).options.map(({ id }) => id)).toEqual([1, 9]);
});
