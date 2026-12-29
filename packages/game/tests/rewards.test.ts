import { expect, test } from "vite-plus/test";
import { rewardProbabilities } from "../src/rewards.ts";

test("单次抽取以整组为分母，同物品不同数量各自保留", () => {
  const rewards = [
    { itemId: 1, quantity: 1, weight: 630 },
    { itemId: 1, quantity: 2, weight: 270 },
    { itemId: 2, quantity: 1, weight: 25 },
  ];
  expect(rewardProbabilities(rewards)).toEqual([
    { itemId: 1, quantity: 1, probability: 630 / 925 },
    { itemId: 1, quantity: 2, probability: 270 / 925 },
    { itemId: 2, quantity: 1, probability: 25 / 925 },
  ]);
});

test("整组未知时保留数量，拒绝只用已知权重作分母", () => {
  const unknown = { itemId: 1, quantity: 2, weight: null };
  expect(rewardProbabilities([unknown])).toEqual([{ itemId: 1, quantity: 2, probability: null }]);
  expect(() => rewardProbabilities([unknown, { itemId: 2, quantity: 1, weight: 10 }])).toThrow(
    /同一组奖励/,
  );
});
