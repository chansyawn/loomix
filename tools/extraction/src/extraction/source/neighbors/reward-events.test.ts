import { expect, test } from "vite-plus/test";
import {
  collection,
  datasetFixture,
  material,
  neighbor,
} from "../../../../../../packages/schema/tests/fixture.ts";
import type { FieldProvenance } from "../../evidence/domain-schema.ts";
import {
  verifyCompanionCardCoverage,
  verifyNeighborRewardEvents,
} from "../../../verify/neighbor-reward-events.ts";
import { readCommonUnlocks } from "./abilities.ts";
import { createFixture, type FixtureRows } from "./fixtures/tables.ts";
import { readRewardEvents } from "./reward-events.ts";

function eventRows(): FixtureRows {
  const event = (id: number, level: number, type: string) => [
    id,
    null,
    level,
    null,
    null,
    null,
    null,
    null,
    type,
  ];
  return {
    226: [
      [2, null, null, { text: "专属称号" }, { text: "可获得友邻专属称号" }],
      [8, 11, null, { text: "专属称号" }],
    ],
    327: [
      [21, null, 19],
      [22, null, 19],
      [23, null, 19],
    ],
    334: [[90, null, { vector: [236] }]],
    420: [
      event(1, 1, "AFFAIR_NPC_PRESENT_GIFT_TO_PLAYER"),
      event(6, 3, "AFFAIR_NPC_DIY_CARD"),
      event(7, 4, "AFFAIR_NPC_PRESENT_GIFT_TO_PLAYER"),
      event(16, 6, "AFFAIR_NPC_FAVOR"),
      event(17, 7, "AFFAIR_NPC_FAVOR"),
      event(28, 3, "AFFAIR_NPC_GIFT_COOK_RECIPE"),
    ],
    476: [
      [11, 6, 99, 100],
      [11, 7, 99, 100],
      [1014, 6, 99, 100],
      [null, 6, 99, 101],
      [null, 7, 99, 101],
      [null, 16, 99, null, null, null, 2],
      [null, 17, 99, null, null, null, 1],
      [null, 28, 99, 1035],
    ],
    566: [
      [1, 301, null, null, null, null, { text: "蛮蛮的" }, { text: "友邻亲密度等级2级后获得。" }],
      [2, 302, null, 1, null, null, { text: "首席导演" }, { text: "友邻亲密度等级2级后获得。" }],
    ],
    575: [
      [100, 3, 22, null, 1, 100],
      [100, 3, 21, null, 1, 100],
      [101, 2, 31, null, 1, 100],
      [1035, 2, 44, null, 1, 5],
    ],
    580: [
      [21, 31],
      [22, 32],
      [23, 33],
    ],
    631: [[236, { text: "蛮蛮赠礼获得" }]],
  };
}

function rewardCatalog() {
  const items = [21, 22, 23].map((id) => ({
    ...material(id),
    image: null,
    kind: "inspoCard" as const,
    inspoBoxId: null,
    front: { background: null },
    craftingRecipe: { productItemId: id + 10, craftingMaterials: null },
    acquisitionHints:
      id === 21
        ? [{ sourceId: 206, label: "蛮蛮友邻事件获得" }]
        : [{ sourceId: 216, label: "蛮蛮相关装修备忘事项获得" }],
  }));
  const collections = [{ ...collection(90, "furniture", [31, 32, 33]), image: null }];
  return { items, collections };
}

test("分别读取两条创想卡事件及专属秘方和挚友服的亲密度条件，排除同类赠礼与通用菜谱", ({
  onTestFinished,
}) => {
  const {
    input: { tables },
    cleanup,
  } = createFixture(eventRows());
  onTestFinished(cleanup);
  const catalog = rewardCatalog();
  const proofs: FieldProvenance[] = [];
  const { rewardEvents, readEventCards } = readRewardEvents(tables, catalog, proofs);
  expect(rewardEvents).toEqual([
    { id: 6, kind: "inspoCard", minBondLevel: 3 },
    { id: 7, kind: "inspoCard", minBondLevel: 4 },
    { id: 16, kind: "recipe", minBondLevel: 6 },
    { id: 17, kind: "clothing", minBondLevel: 7 },
  ]);
  expect(readEventCards(1015)).toEqual({ inspoCardIds: [], furnitureCollectionId: null });
  const cards = readEventCards(11);
  expect(cards).toEqual({ inspoCardIds: [21, 22], furnitureCollectionId: 90 });
  const dataset = datasetFixture();
  Object.assign(dataset.catalog, catalog);
  dataset.neighbors = {
    commonUnlocks: readCommonUnlocks(tables, []),
    rewardEvents,
    neighbors: [
      {
        ...neighbor(11),
        exclusiveRewards: {
          ...cards,
          recipeItemId: null,
          clothingItemIds: [],
          titleIds: [301, 302],
        },
      },
    ],
  };
  const verify = () => verifyNeighborRewardEvents(dataset, tables, proofs);
  verify();
  const expected = [{ neighborId: 11, cardId: 22, sourceIds: [216] }];
  const coverage = () => verifyCompanionCardCoverage(dataset, tables, expected);
  coverage();
  expect(() => verifyCompanionCardCoverage(dataset, tables, [])).toThrow(/奖组和获取提示差异/);
  cards.inspoCardIds.pop();
  expect(verify).toThrow(/创想卡事件奖组/);
  expect(coverage).toThrow(/奖组和获取提示差异/);
  cards.inspoCardIds.splice(0, 1, 22);
  expect(coverage).toThrow(/缺少创想卡 21/);
  cards.inspoCardIds.unshift(21);
  dataset.neighbors.commonUnlocks[0]!.unlockLevel = 7;
  expect(verify).toThrow(/称号 301/);
  dataset.neighbors.commonUnlocks[0]!.unlockLevel = 2;
  rewardEvents[2]!.minBondLevel = 3;
  expect(verify).toThrow(/亲密度条件/);
  rewardEvents[2]!.minBondLevel = 6;
  proofs
    .find((proof) => proof.fieldPath === "exclusiveRewards.inspoCardIds" && proof.entity.id === 11)!
    .sources.pop();
  expect(verify).toThrow(/provenance sources/);
});

test("一张卡同时指向多个套组、同一友邻的卡分属不同套组或事件分池时停止归并", ({
  onTestFinished,
}) => {
  const rows = eventRows();
  const {
    input: { tables },
    cleanup,
  } = createFixture(rows);
  onTestFinished(cleanup);
  const catalog = rewardCatalog();
  catalog.collections.push({ ...collection(91, "furniture", [31]), image: null });
  const read = () => readRewardEvents(tables, catalog, []).readEventCards(11);
  expect(read).toThrow(/创想卡 21 未指向唯一家具套组/);
  catalog.collections[0]!.memberIds = [32, 33];
  expect(read).toThrow(/跨越多个家具套组/);
  rows[476]![1]![3] = 200;
  rows[575]!.push([200, 2, 21, null, 1, 100]);
  const split = createFixture(rows);
  onTestFinished(split.cleanup);
  expect(() =>
    readRewardEvents(split.input.tables, rewardCatalog(), []).readEventCards(11),
  ).toThrow(/创想卡事件分组/);
});
