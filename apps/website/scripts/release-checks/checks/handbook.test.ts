import type { WebsiteResources } from "@loomix/schema/website-resources";
import { expect, test } from "vite-plus/test";
import { handbookCheck } from "./handbook.ts";

function resources() {
  return {
    dataset: {
      catalog: {
        gathering: [{ activity: "mining" }, { activity: "felling" }, { activity: "digging" }],
        hangoutGames: [{ activity: "fish" }, { activity: "treasure" }],
      },
      lifeGuide: { pages: [13, 15, 79, 105, 18, 908].map((id) => ({ id })) },
    },
  } as WebsiteResources;
}

test("手册玩法有奖励且关联的指南分页齐全时通过", async () => {
  expect((await handbookCheck.run(resources())).issues).toEqual([]);
});

test("分别报告采集和小游戏的奖励缺失", async () => {
  const input = resources();
  input.dataset.catalog.gathering.pop();
  input.dataset.catalog.hangoutGames = [];
  const { issues } = await handbookCheck.run(input);
  expect(issues.map((issue) => issue.path)).toEqual(["digging", "hangouts"]);
});

test("关联分页缺失时能区分同名指南中的砍树和敲矿，并报告各玩法的失效链接", async () => {
  const input = resources();
  input.dataset.lifeGuide.pages = [];
  const { issues } = await handbookCheck.run(input);
  expect(issues.map((issue) => issue.path)).toEqual([
    "mining/15",
    "mining/908",
    "felling/13",
    "digging/79",
    "hangouts/18",
    "hangouts/105",
  ]);
});
