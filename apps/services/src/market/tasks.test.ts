import { expect, test, vi } from "vite-plus/test";
import { AccountTasks } from "./tasks.ts";
import type { RefreshQuery } from "@loomix/schema/market/request";

const automatic: RefreshQuery = {
  kind: "refresh",
  server: "cn",
  category: "crops",
  itemId: 1,
  automatic: true,
  version: "test",
};

test("区服切换串行化，手动请求优先于等待中的自动补采，重复请求共享结果", async () => {
  const tasks = new AccountTasks();
  const order: string[] = [];
  let release!: () => void;
  const cron = tasks.scheduled(async () => {
    order.push("开始定时");
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    order.push("结束定时");
  });
  const first = tasks.refresh(automatic, async () => {
    order.push("自动");
    return undefined;
  });
  const second = tasks.refresh({ ...automatic, itemId: 2 }, async (auto) => {
    order.push(auto ? "自动" : "手动");
    return "unavailable";
  });
  const ignored = vi.fn(async () => undefined);
  const merged = tasks.refresh({ ...automatic, itemId: 2, automatic: false }, ignored);
  expect(merged).toBe(second);
  expect(order).toEqual(["开始定时"]);
  release();
  await Promise.all([first, second, cron]);
  expect(await merged).toBe("unavailable");
  expect(ignored).not.toHaveBeenCalled();
  expect(order).toEqual(["开始定时", "结束定时", "手动", "自动"]);
});
test("异常释放账号，不会锁死下一次补采", async () => {
  const tasks = new AccountTasks();
  await expect(
    tasks.refresh(automatic, async () => {
      throw new Error("错误");
    }),
  ).rejects.toThrow("错误");
  await expect(tasks.refresh(automatic, async () => undefined)).resolves.toBeUndefined();
});

test("排队超时直接回复限流，原任务完成后不会再执行过期请求", async () => {
  vi.useFakeTimers();
  try {
    const tasks = new AccountTasks();
    let release!: () => void;
    const current = tasks.scheduled(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const work = vi.fn(async () => undefined);
    const pending = tasks.refresh(automatic, work);
    await vi.advanceTimersByTimeAsync(12_000);
    await expect(pending).resolves.toEqual({ reason: "queue_timeout", retryAt: Date.now() + 3000 });
    release();
    await current;
    expect(work).not.toHaveBeenCalled();
    await tasks.refresh(automatic, work);
    expect(work).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

test("队列满时仍合并在途请求，接管排队不超出原单品时限", async () => {
  vi.useFakeTimers();
  try {
    const tasks = new AccountTasks();
    let resolve!: () => void;
    const promise = new Promise<void>((done) => {
      resolve = done;
    });
    const current = tasks.scheduled(() => promise);
    const work = vi.fn(async () => undefined);
    const pending = Array.from({ length: 8 }, (_, i) =>
      tasks.refresh({ ...automatic, itemId: i + 1 }, work, Date.now() + 800),
    );
    expect(tasks.refresh(automatic, work)).toBe(pending[0]);
    await expect(tasks.refresh({ ...automatic, itemId: 9 }, work)).resolves.toMatchObject({
      reason: "queue_full",
    });
    await vi.advanceTimersByTimeAsync(800);
    const results = await Promise.all(pending);
    expect(results).toEqual(Array(8).fill({ reason: "queue_timeout", retryAt: Date.now() + 3000 }));
    resolve();
    await current;
    expect(work).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
