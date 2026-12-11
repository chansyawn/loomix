import { expect, test, vi } from "vite-plus/test";
import { forEachConcurrent } from "../src/concurrency.ts";

test.each([0, -1, 1.5, NaN, Infinity])("拒绝无效的并发数 %s", async (concurrency) => {
  const visit = vi.fn(async () => {});
  await expect(forEachConcurrent([1], concurrency, visit)).rejects.toThrow(RangeError);
  expect(visit).not.toHaveBeenCalled();
});
