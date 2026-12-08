import { expect, test } from "vite-plus/test";
import { forEachConcurrent } from "./concurrency.ts";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("任务失败后停止领取任务并等待在途批次结束", async () => {
  const started: number[] = [];
  const failure = new Error("export failed");
  const release = deferred();
  const failed = deferred();
  let settled = false;
  const running = forEachConcurrent([1, 2, 3], 2, async (item) => {
    started.push(item);
    if (item === 1) {
      failed.resolve();
      throw failure;
    }
    await release.promise;
  }).finally(() => {
    settled = true;
  });
  const rejected = expect(running).rejects.toBe(failure);
  await failed.promise;
  expect(started).toEqual([1, 2]);
  expect(settled).toBe(false);
  release.resolve();
  await rejected;
  expect(started).toEqual([1, 2]);
  await expect(forEachConcurrent([1], 0, async () => {})).rejects.toThrow("--jobs");
});
