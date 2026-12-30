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
import { gatheringRewards, selectGathering } from "./search";
import { groupLocation } from "./location";
import {
  gatheringCondition,
  gatheringReferences,
  gatheringTitle,
  remainingSourceHints,
} from "./labels";

function fixtureDataset() {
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
      fruitItemId: 8,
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
      rewards: [
        { itemId: 7, quantity: 1, weight: 75 },
        { itemId: 2, quantity: 1, weight: 24, specialDrop: true },
        { itemId: 10, quantity: 1, weight: 1, specialDrop: true },
      ],
    },
    {
      id: "felling:6",
      activity: "felling",
      itemId: 6,
      gatherCount: 3,
      rewards: [
        { itemId: 4, quantity: 1, weight: 19, dailyDropLimit: { groupId: 1, count: 2 } },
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
  return dataset;
}

function fixture(dataset = fixtureDataset()) {
  const { catalog, gameplayTags } = dataset;
  const images = imageIndexFixture(catalog);
  const data = omnidexDetailFixture(catalog, images, gameplayTags);
  const detail = (id: number) => buildOmnidexDetailDocument(data, id, dataset);
  const abilities = [
    {
      id: 1011,
      name: "多杰朗",
      avatar: null,
      abilities: [
        { name: "制帽师的好运帽", description: null, unlockLevel: 2, additionalRequirement: null },
      ],
    },
  ];
  return {
    gathering: data.gathering.groups,
    hangouts: data.hangouts.rewards,
    abilities,
    detail,
    images,
  };
}

test("手册与物品反查使用同一份采集结果，规则独立计算，创想卡回到家具的卡片章节", () => {
  const { gathering, detail, images, hangouts, abilities } = fixture();
  const path = "handbook/activities";
  const encode = createViewEncoder(images, "zh-CN");
  const activities = { gathering, hangouts, abilities };
  expect(decodeView(encode(path, activities), "zh-CN", path).data).toEqual(activities);
  expect(gathering[0]).toMatchObject({
    gatherCount: 5,
    hasSpecialDrops: true,
    rewards: [{ probability: 0.75 }, { probability: 0.24 }, { probability: 0.01 }],
  });
  expect(gathering[1]).toMatchObject({
    gatherCount: 3,
    dailyCardLimit: 2,
    rewards: [{ probability: 19 / 649 }, { probability: 630 / 649 }],
  });
  expect(gathering[4].rewards[0].probability).toBeNull();
  expect(gathering[2].rewards).toMatchObject([
    { id: 3, quantity: 2, probability: 450 / 1010 },
    { id: 3, quantity: 1, probability: 450 / 1010 },
    { id: 4, probability: 110 / 1010 },
  ]);
  expect(gathering[3].rewards[0].probability).toBe(1);
  expect(detail(6).itemRelations?.felling).toEqual(gathering[1]);
  expect(detail(6).model.detail).toMatchObject({ fruit: { id: 8 } });
  expect(detail(8).model.detail).toMatchObject({ sourceTrees: [{ id: 6 }] });
  expect(detail(8).itemRelations?.gatheringSources).toMatchObject([
    { activity: "felling", id: 6, quantity: 1, probability: 630 / 649, dailyCardLimit: 2 },
  ]);
  expect(detail(2).itemRelations?.gatheringSources).toMatchObject([
    {
      activity: "mining",
      id: 1,
      name: "铁矿",
      quantity: 1,
      probability: 0.24,
      hasSpecialDrops: true,
    },
  ]);
  expect(detail(3).itemRelations?.gatheringSources).toMatchObject([
    { activity: "digging", id: 19, quantity: 2, probability: 450 / 1010 },
    { activity: "digging", id: 19, quantity: 1, probability: 450 / 1010 },
    { activity: "digging", id: 22, quantity: 2, probability: 1 },
  ]);
  expect(detail(7).itemRelations?.gatheringSources).toMatchObject([
    { probability: 0.75, hasSpecialDrops: true },
    { probability: null },
  ]);
  expect(itemLocation(gathering[2].rewards[2])).toMatchObject({
    params: { id: "5" },
    hash: "inspo-cards",
  });
  expect(detail(5).cardDetails?.[4]?.gatheringSources).toMatchObject([
    { activity: "felling", probability: 19 / 649, dailyCardLimit: 2 },
    { activity: "digging", probability: 110 / 1010 },
  ]);
  expect(detail(5).itemRelations?.gatheringSources).toBeUndefined();
});

test("只合并已有采集记录的通用提示，保留并行来源和带条件的原文", () => {
  const { detail } = fixture();
  const felling = { sourceId: 130, label: "伐木" };
  const mining = { sourceId: 137, label: "敲矿" };
  const digging = { sourceId: 121, label: "铲子挖取获得" };
  const box = { sourceId: 190, label: "开启礼盒" };
  const condition = { sourceId: 138, label: "推荐：铁矿敲矿可能获得" };
  const hints = [felling, mining, digging, box, condition];
  const mine = detail(7).itemRelations?.gatheringSources;
  expect(remainingSourceHints(hints, mine)).toEqual([felling, digging, box, condition]);
  expect(remainingSourceHints(hints, detail(5).cardDetails?.[4]?.gatheringSources)).toEqual([
    mining,
    box,
    condition,
  ]);
  const memo = { sourceId: 101, label: "完成相关备忘事项" };
  expect(
    remainingSourceHints(
      [{ sourceId: 140, label: "推荐：挖掘土包可能获得" }, memo],
      detail(3).itemRelations?.gatheringSources,
    ),
  ).toEqual([memo]);
  expect(remainingSourceHints(hints)).toEqual(hints);
  const sameLabel = { ...condition, label: mining.label };
  expect(remainingSourceHints([mining, sameLabel], mine)).toEqual([sameLabel]);
  expect(remainingSourceHints([{ ...mining, label: "Mining" }], mine)).toEqual([]);
});

test("采集次数按每棵树和每个矿点说明，只有树木标注每日次数", () => {
  const [mine, tree] = fixture().gathering;
  expect(gatheringCondition(tree)).toBe("每棵树每天可砍 3 次");
  expect(gatheringCondition(mine)).toBe("每个矿点可敲击 5 次");
});

test("合并对照时按实际掉落范围概括创想卡限制，筛选后只标记可见的来源", () => {
  const [mine, tree, , , otherMine] = fixture().gathering;
  if (tree.activity !== "felling") throw new Error("缺少树种");
  const otherTree = { ...tree, id: 20, name: "松树", dailyCardLimit: undefined };
  const materialsOnly = { ...otherTree, rewards: tree.rewards.filter((reward) => !reward.card) };
  expect(gatheringReferences([materialsOnly, tree])[0].scope).toBe("含创想卡的树种");
  expect(gatheringReferences([tree, otherTree])[0].scope).toBe("银杏树");
  expect(gatheringReferences([tree])[0].scope).toBe("");
  expect(gatheringReferences([materialsOnly, otherTree])).toEqual([]);
  expect(gatheringReferences([mine, otherMine])[0].scope).toBe("铁矿");
  expect(gatheringReferences([tree, { ...otherTree, dailyCardLimit: 1 }])).toMatchObject([
    { scope: "银杏树", note: { description: expect.stringMatching(/推测.*2 张/) } },
    { scope: "松树", note: { description: expect.stringMatching(/推测.*1 张/) } },
  ]);
});

test("从物品反查仍按完整奖池说明概率，土包中的创想卡不触发砍树限额", () => {
  const { gathering, detail } = fixture();
  const wood = detail(8).itemRelations!.gatheringSources!;
  const stones = detail(7).itemRelations!.gatheringSources!;
  expect(gatheringReferences(wood)).toEqual(gatheringReferences([gathering[1]]));
  expect(gatheringReferences(stones)).toMatchObject([
    { scope: "铁矿", note: { description: expect.stringContaining("特殊掉落") } },
  ]);
  expect(gatheringReferences([gathering[2]])).toEqual([]);
  expect(gatheringReferences([stones[1]])).toEqual([]);
});

test("掉落条件随资料变化，去掉标记时同一树种和矿点的正反向说明一起消失", () => {
  const dataset = fixtureDataset();
  const [mine, tree] = dataset.catalog.gathering;
  if (mine.activity !== "mining" || tree.activity !== "felling") throw new Error("缺少采集组");
  for (const reward of mine.rewards) delete reward.specialDrop;
  delete tree.rewards[0].dailyDropLimit;
  const { gathering, detail } = fixture(dataset);
  expect(gatheringReferences(gathering)).toEqual([]);
  expect(gatheringReferences(detail(7).itemRelations!.gatheringSources!)).toEqual([]);
  expect(gatheringReferences(detail(8).itemRelations!.gatheringSources!)).toEqual([]);
  expect(gatheringReferences(detail(5).cardDetails![4]!.gatheringSources!)).toEqual([]);
  expect(gathering[1].rewards[0].probability).toBe(19 / 649);
});

test("限额数量取自奖励，出现不同限额时要求复核同一奖池的说明", () => {
  const dataset = fixtureDataset();
  const tree = dataset.catalog.gathering[1];
  if (tree.activity !== "felling") throw new Error("缺少树种");
  const card = tree.rewards[0];
  card.dailyDropLimit = { groupId: 1, count: 3 };
  const { detail } = fixture(dataset);
  expect(
    gatheringReferences(detail(8).itemRelations!.gatheringSources!)[0].note.description,
  ).toContain("3 张");
  tree.rewards.push({ ...card, quantity: 2, dailyDropLimit: { groupId: 2, count: 1 } });
  expect(() => fixture(dataset)).toThrow("需复核说明");
});

test("完整表按一次定位的锚点找到矿点、树木和土包", () => {
  const { gathering } = fixture();
  const [, tree, regular, party, otherMine] = gathering;
  expect(groupLocation(tree)).toMatchObject({ search: { activity: "felling" }, hash: "tree-6" });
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

test("按掉落物筛选保留每组的概率、其他产物和公共列，无效筛选回到全部", () => {
  const { gathering } = fixture();
  const all = selectGathering(gathering, { activity: "mining" });
  const selected = selectGathering(gathering, { activity: "mining", drop: 2 });
  expect(selected.visible).toEqual([gathering[0]]);
  expect(selected.selected).toMatchObject({ name: "铁矿石", probability: 0.24 });
  expect(selected.common).toEqual(all.common);
  expect(selected.common.map(({ id }) => id)).toEqual([7]);
  expect(selectGathering(gathering, { activity: "mining", drop: 7 }).visible).toEqual(all.visible);
  expect(selectGathering(gathering, { activity: "mining", drop: 999 })).toEqual(all);
});

test("详情按概率展示，速查优先显示选中的创想卡并保留同组的其他奖励", () => {
  const tree = fixture().gathering[1];
  const [card, wood] = tree.rewards;
  const rare = { ...card, id: 42, probability: 0.01 };
  const common = { ...card, probability: 0.09 };
  const material = { ...wood, probability: 0.9 };
  const group = { ...tree, rewards: [rare, material, common] };
  expect(gatheringRewards(group)).toEqual({ materials: [material], cards: [common, rare] });
  expect(gatheringRewards(group, rare.id)).toEqual({
    materials: [material],
    cards: [rare, common],
  });
  expect(group.rewards).toEqual([rare, material, common]);
});

test("按友邻或专属能力搜索定位同一位友邻", () => {
  for (const word of ["多杰朗", "好运帽"])
    expect(findActivities(fixture(), word)).toMatchObject([
      { activity: "abilities", anchor: "neighbor-1011" },
    ]);
});

test("手册资料拒绝缺少概率或玩法不匹配的参考说明", () => {
  const { gathering, images, hangouts, abilities } = fixture();
  const path = "handbook/activities";
  const encode = createViewEncoder(images, "zh-CN");
  for (const invalid of [
    { ...gathering[4], hasSpecialDrops: true as const },
    { ...gathering[0], dailyCardLimit: 2 },
    { ...gathering[1], hasSpecialDrops: true as const },
    { ...gathering[2], dailyCardLimit: 2 },
  ]) {
    expect(() =>
      decodeView(encode(path, { gathering: [invalid], hangouts, abilities }), "zh-CN", path),
    ).toThrow();
  }
});

test("采集视图按组检查单次抽取概率之和，允许浮点误差", () => {
  const { gathering, images, hangouts, abilities } = fixture();
  const path = "handbook/activities";
  const encode = createViewEncoder(images, "zh-CN");
  const group = gathering[0];
  const decode = (chances: (number | null)[]) =>
    decodeView(
      encode(path, {
        hangouts,
        abilities,
        gathering: [
          {
            ...group,
            rewards: chances.map((probability, index) => ({
              ...group.rewards[index],
              probability,
            })),
          },
        ],
      }),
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
    { activity: "mining", name: "铁矿石", drop: 2 },
    { activity: "hangouts", name: "铁矿石", anchor: "hangout-fish-win-2" },
  ]);
  expect(findActivities(data, "银杏树")).toMatchObject([{ activity: "felling", anchor: "tree-6" }]);
  expect(findActivities(data, "木桌").map((result) => result.activity)).toEqual([
    "felling",
    "digging",
  ]);
  const results = findActivities(data, "陨星矿石");
  expect(results).toHaveLength(1);
  expect(selectGathering(data.gathering, results[0]).options.map((group) => group.id)).toEqual([
    19, 22,
  ]);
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
  expect(source).toMatchObject({ activity: "felling", anchor: "tree-20" });
  expect(reward).toMatchObject({ activity: "felling", drop: 21 });
  expect(source.caption).not.toBe(reward.caption);
  const result = selectGathering(data.gathering, reward);
  expect(result.visible).toEqual([bamboo]);
  expect(result.options).toEqual([tree, bamboo]);
  const [ore] = findActivities(data, "流金石");
  expect(selectGathering(data.gathering, ore).options.map(({ id }) => id)).toEqual([1, 9]);
});
