import { afterEach, expect, test, vi } from "vite-plus/test";
import type { ActiveBoard, RefreshedItem } from "@loomix/schema/market";

const item = { id: 60786, category: "clothing" } as const;
const now = Date.UTC(2027, 0, 1);
const board: ActiveBoard = {
  version: "v1",
  updatedAt: new Date(now).toISOString(),
  endsAt: new Date(now + 300_000).toISOString(),
  status: "fresh",
  canRefresh: true,
  items: [],
  checkedAt: {},
};

async function setup() {
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  const request = vi.fn<typeof fetch>(async () =>
    Response.json({
      server: "cn",
      category: item.category,
      itemId: item.id,
      version: board.version,
      updatedAt: new Date(Date.now()).toISOString(),
      checkedAt: new Date(Date.now()).toISOString(),
      item: null,
    } satisfies RefreshedItem),
  );
  vi.stubGlobal("fetch", request);
  const { refreshOffers, refreshAvailableAt } = await import("./data");
  return { request, clock, refreshOffers, refreshAvailableAt };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

test("详情和弹窗同时查询空报价只发一次条件补采，后续手动刷新不带空值条件", async () => {
  const { request, refreshOffers, clock } = await setup();
  const detail = refreshOffers("cn", item, board, true);
  const dialog = refreshOffers("cn", item, board, true);
  expect(await Promise.all([detail, dialog])).toEqual([200, 200]);
  expect(request).toHaveBeenCalledTimes(1);
  const path = "/api/market/v1/cn/clothing/60786/refresh?version=v1";
  expect(request).toHaveBeenCalledWith(
    path + "&automatic=true",
    expect.objectContaining({ method: "POST" }),
  );
  clock.mockReturnValue(now + 30_000);
  expect(await refreshOffers("cn", item, board, false)).toBe(200);
  expect(request).toHaveBeenLastCalledWith(path, expect.objectContaining({ method: "POST" }));
});

test("暂停和到期时跳过补采，限流时按服务端等待时间与物品冷却中较晚的时间恢复", async () => {
  const { request, refreshOffers, refreshAvailableAt, clock } = await setup();
  expect(await refreshOffers("cn", item, { ...board, canRefresh: false }, true)).toBe(503);
  expect(await refreshOffers("cn", item, { ...board, endsAt: board.updatedAt }, false)).toBe(409);
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(
    new Response(null, { status: 429, headers: { "Retry-After": "45" } }),
  );
  expect(await refreshOffers("cn", item, board, true)).toBe(429);
  expect(refreshAvailableAt(board.updatedAt)).toBe(now + 45_000);
  clock.mockReturnValue(now + 44_999);
  expect(await refreshOffers("cn", item, board, false)).toBe(429);
  expect(request).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(now + 45_000);
  expect(await refreshOffers("cn", item, board, false)).toBe(200);
  expect(refreshAvailableAt(new Date(Date.now()).toISOString())).toBe(now + 75_000);
  expect(request).toHaveBeenCalledTimes(2);
});
