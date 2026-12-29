import { expect, test } from "vite-plus/test";
import { emptyDataset } from "@loomix/schema/dataset";
import { buildSearchIndex } from "@loomix/schema/website-resources";
import {
  addFixtureRecords,
  fixtureContext,
  fixtureSource,
  imageIndexFixture,
  omnidexDetailFixture,
} from "../data/fixture";
import { relatedItemLocation } from "../entry-location";
import { buildOmnidexDetailDocument } from "./document";

test("未确认支付货币时只提供店名和上游礼盒名称", () => {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  const { catalog, gameplayTags } = dataset;
  catalog.shops.push({ id: "galacticBazaar", name: "星空街市" });
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      kind: "utilityItem",
      id: 1,
      name: "街市头饰礼盒",
      giftBox: {
        kind: "random",
        sources: [
          { kind: "shop", shopId: "galacticBazaar" },
          { kind: "otherBox", itemId: 2 },
        ],
        rewards: [{ itemId: 3, quantity: 1, weight: 16 }],
      },
    },
    { kind: "reference", id: 2, name: "街市礼盒" },
    { kind: "clothing", id: 3, name: "头饰" },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const detail = buildOmnidexDetailDocument(data, 1, dataset);
  expect(detail.quotes).toBeUndefined();
  expect(detail.itemRelations?.giftBox?.sources).toEqual([
    { kind: "shop", name: "星空街市" },
    { kind: "otherBox", name: "街市礼盒" },
  ]);
  expect(data.index.byId.get(2)).toBeUndefined();
});

test("开盒概率按各盒权重计算，创想卡来源与跳转归属卡片章节", () => {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  const { catalog, gameplayTags } = dataset;
  const reward = { itemId: 3, quantity: 2, weight: 10 };
  addFixtureRecords(
    catalog,
    gameplayTags,
    {
      kind: "utilityItem",
      id: 1,
      name: "访客的赠礼",
      giftBox: {
        kind: "random",
        sources: [{ kind: "visitorGift", itemId: 6 }],
        rewards: [reward, { itemId: 4, quantity: 1, weight: 20 }],
      },
    },
    {
      kind: "utilityItem",
      id: 2,
      name: "材料礼盒",
      giftBox: { kind: "random", sources: [{ kind: "visitorGift", itemId: 6 }], rewards: [reward] },
    },
    { kind: "material", id: 3, name: "木材" },
    {
      kind: "inspoCard",
      id: 4,
      name: "创想卡：木桌",
      craftingRecipe: { productItemId: 5, craftingMaterials: null },
    },
    { kind: "furniture", id: 5, name: "木桌" },
    { kind: "reference", id: 6, name: "友情惊喜礼盒" },
  );
  const data = omnidexDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
  const detail = (id: number) => buildOmnidexDetailDocument(data, id, dataset);
  expect(data.view.utilityItems.map((item) => item.utilityType)).toEqual(["giftBox", "giftBox"]);
  const search = buildSearchIndex(dataset);
  expect(search).toContainEqual({
    kind: "item",
    itemKind: "utilityItem",
    id: 1,
    name: "访客的赠礼",
  });
  expect(data.index.byId.get(6)).toBeUndefined();
  const box = detail(1).itemRelations!.giftBox!;
  expect(box.sources).toEqual([{ kind: "visitorGift", name: "友情惊喜礼盒" }]);
  expect(box.rewards).toMatchObject([
    { id: 3, name: "木材", quantity: 2, probability: 1 / 3 },
    {
      id: 4,
      name: "创想卡：木桌",
      quantity: 1,
      probability: 2 / 3,
      card: { kind: "inspoCard", targetId: 5 },
    },
  ]);
  expect(box.rewards[0]).not.toHaveProperty("weight");
  expect(relatedItemLocation(box.rewards[1])).toMatchObject({
    params: { id: "5" },
    hash: "inspo-cards",
  });
  expect(detail(3).itemRelations?.sourceGiftBoxes).toMatchObject([
    { id: 1, probability: 1 / 3 },
    { id: 2, probability: 1 },
  ]);
  const furniture = detail(5);
  expect(furniture.itemRelations?.sourceGiftBoxes).toBeUndefined();
  expect(furniture.cardDetails?.[4]?.sourceGiftBoxes).toMatchObject([
    { id: 1, name: "访客的赠礼", probability: 2 / 3 },
  ]);
});
