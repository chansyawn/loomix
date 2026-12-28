import type { Item } from "@loomix/schema/catalog";
import type { GameplayTag } from "@loomix/schema/gameplay-tags";
import type { WebsiteResources } from "@loomix/schema/website-resources";
import { expect, test } from "vite-plus/test";
import { personalGuides } from "../../../src/features/neighbors/guides.ts";
import { guidePages } from "../../../src/features/handbook/guide-pages.ts";
import { handbookCheck } from "./handbook.ts";

function resources() {
  return {
    dataset: {
      neighbors: {
        neighbors: [...personalGuides].map(([id, { level }]) => ({
          id,
          abilities: [{ unlockLevel: level }],
        })),
      },
      gameplayTags: { tags: [] as GameplayTag[] },
      catalog: {
        items: [] as Item[],
        purchaseOffers: [
          { shopId: "galacticBazaar", currencyItemId: 200006, deliveredItemId: 200007 },
        ],
        gathering: [{ activity: "mining" }, { activity: "felling" }, { activity: "digging" }],
        hangoutGames: [{ activity: "fish" }, { activity: "treasure" }],
      },
      lifeGuide: {
        pages: Object.values(guidePages).map((target) => ({
          ...target,
          keyboard: {
            title: "如何用镐斧？",
            body: [{ text: "使用镐斧" }],
            image: null,
            video: null,
          },
          touch: null,
        })),
      },
    },
  } as WebsiteResources;
}

test("手册玩法有奖励且关联的指南分页齐全时通过", async () => {
  expect((await handbookCheck.run(resources())).issues).toEqual([]);
});

test("友邻专属指南复核具体解锁等级，不能用同一友邻的其他能力替代", async () => {
  const input = resources();
  const garden = input.dataset.neighbors.neighbors.find((neighbor) => neighbor.id === 1010)!;
  garden.abilities[0]!.unlockLevel = 5;
  const { issues } = await handbookCheck.run(input);
  expect(issues.map((issue) => issue.path)).toEqual(["neighbors/1010/275"]);
});

test("分别报告采集和小游戏的奖励缺失", async () => {
  const input = resources();
  input.dataset.catalog.gathering.pop();
  input.dataset.catalog.hangoutGames = [];
  const { issues } = await handbookCheck.run(input);
  expect(issues.map((issue) => issue.path)).toEqual(["digging", "hangouts"]);
});

test("关联检查区分同名指南中的砍树和敲矿，发现已移除及移位的分页", async () => {
  const input = resources();
  const guide = input.dataset.lifeGuide;
  guide.pages = guide.pages.filter((page) => page.id !== 13);
  guide.pages.find((page) => page.id === 15)!.page = 1;
  guide.pages.find((page) => page.id === 908)!.groupId = 10;
  guide.pages.find((page) => page.id === 79)!.categoryId = 1;
  const { issues } = await handbookCheck.run(input);
  expect(issues.map((issue) => issue.path).sort((a = "", b = "") => a.localeCompare(b))).toEqual([
    "felling/13",
    "lucaArbor/79",
    "mining/15",
    "stoneAppraisal/908",
  ]);
});

test("校验当前设备实际读取的标题和正文，触屏缺页沿用键鼠", async () => {
  const input = resources();
  const mining = input.dataset.lifeGuide.pages.find((page) => page.id === 15)!;
  mining.touch = { ...mining.keyboard, title: "  " };
  const felling = input.dataset.lifeGuide.pages.find((page) => page.id === 13)!;
  felling.keyboard.body = [{ text: "\n" }];
  const { issues } = await handbookCheck.run(input);
  expect(issues.map((i) => i.path).sort((a = "", b = "") => a.localeCompare(b))).toEqual([
    "felling/13/keyboard",
    "felling/13/touch",
    "mining/15/touch",
  ]);
});
