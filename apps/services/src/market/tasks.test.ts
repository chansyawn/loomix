import { expect, test, vi } from "vite-plus/test";
import { AccountTasks } from "./tasks.ts";
import type { RefreshQuery } from "@loomix/schema/market/request";

const query: RefreshQuery = {
  kind: "refresh",
  onlyWithCode: false,
  server: "cn",
  category: "furniture",
  itemId: 1,
  version: "test",
};

test("区服切换串行化，补采按入队顺序执行，重复请求共享结果", async () => {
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
  const first = tasks.refresh(query, async () => {
    order.push("第一件");
    return undefined;
  });
  const second = tasks.refresh({ ...query, itemId: 2 }, async () => {
    order.push("第二件");
    return "unavailable";
  });
  const ignored = vi.fn(async () => undefined);
  const merged = tasks.refresh({ ...query, itemId: 2 }, ignored);
  expect(merged).toBe(second);
  expect(order).toEqual(["开始定时"]);
  release();
  await Promise.all([first, second, cron]);
  expect(await merged).toBe("unavailable");
  expect(ignored).not.toHaveBeenCalled();
  expect(order).toEqual(["开始定时", "结束定时", "第一件", "第二件"]);
});
test("异常释放账号，不会锁死下一次补采", async () => {
  const tasks = new AccountTasks();
  await expect(
    tasks.refresh(query, async () => {
      throw new Error("错误");
    }),
  ).rejects.toThrow("错误");
  await expect(tasks.refresh(query, async () => undefined)).resolves.toBeUndefined();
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
    const pending = tasks.refresh(query, work);
    await vi.advanceTimersByTimeAsync(12_000);
    await expect(pending).resolves.toEqual({ reason: "queue_timeout", retryAt: Date.now() + 3000 });
    release();
    await current;
    expect(work).not.toHaveBeenCalled();
    await tasks.refresh(query, work);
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
      tasks.refresh({ ...query, itemId: i + 1 }, work, Date.now() + 800),
    );
    expect(tasks.refresh(query, work)).toBe(pending[0]);
    await expect(tasks.refresh({ ...query, itemId: 9 }, work)).resolves.toMatchObject({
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
