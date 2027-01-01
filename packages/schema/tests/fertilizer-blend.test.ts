import { expect, test } from "vite-plus/test";
import { parseFertilizerBlend } from "../src/fertilizer-blend/index.ts";
import { fertilizerFixture } from "./fertilizer-fixture.ts";

const data = fertilizerFixture();

test("资源拒绝与客户端档位不一致的显示等级", () => {
  const tier = data.levels[0]!;
  expect(() =>
    parseFertilizerBlend({ ...data, levels: [{ ...tier, displayLevel: tier.level }] }),
  ).toThrow(/displayLevel/);
});

test("资源拒绝乱序和缺失的产出或耗时档位", () => {
  const tier = data.levels[0]!;
  for (const invalid of [
    { ...tier, output: [...tier.output].reverse() },
    { ...tier, time: [...tier.time].reverse() },
    { ...tier, output: [] },
    { ...tier, time: [] },
  ]) {
    expect(() => parseFertilizerBlend({ ...data, levels: [invalid] })).toThrow();
  }
});
