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
import { selectGathering } from "./selection";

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
    { id: 6, kind: "plant", name: "银杏树", drops: [{ itemId: 4, source: "felling" }] },
  );
  const ore = { itemId: 3, quantity: 2, weight: 450 };
  catalog.gathering = [
    {
      id: "mining:1",
      activity: "mining",
      itemId: 1,
      rewards: [{ itemId: 2, quantity: 1, weight: null }],
    },
    {
      id: "felling:6",
      activity: "felling",
      itemId: 6,
      rewards: [{ itemId: 4, quantity: 1, weight: null }],
    },
    {
      id: "digging:19",
      activity: "digging",
      ruleId: 19,
      rewards: [ore, { ...ore, quantity: 1 }, { itemId: 4, quantity: 1, weight: 110 }],
    },
    { id: "digging:22", activity: "digging", ruleId: 22, rewards: [ore] },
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
  expect(gathering[0].rewards[0].probability).toBeNull();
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

test("跨玩法搜索同一奖励时各保留一次，同一土包物品的不同数量和规则均可定位", () => {
  const data = fixture();
  expect(findActivities(data, "铁矿石")).toEqual([
    { activity: "mining", name: "铁矿石", item: 2 },
    { activity: "hangouts", name: "铁矿石", item: 2 },
  ]);
  expect(findActivities(data, "银杏树")).toMatchObject([{ activity: "felling", source: 6 }]);
  expect(findActivities(data, "木桌").map((result) => result.activity)).toEqual([
    "felling",
    "digging",
  ]);
  const results = findActivities(data, "陨星矿石");
  expect(results).toHaveLength(1);
  expect(selectGathering(data.gathering, results[0]).options.map((group) => group.id)).toEqual([
    19, 22,
  ]);
  expect(selectGathering(data.gathering, { activity: "felling", source: 999 }).selected?.id).toBe(
    6,
  );
});
