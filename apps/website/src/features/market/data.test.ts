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
      endsAt: board.endsAt,
      offers: [],
      item: null,
    } satisfies RefreshedItem),
  );
  vi.stubGlobal("fetch", request);
  const { checkShopItem } = await import("./data");
  return { request, clock, checkShopItem };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

test("同一分享弹窗的并发单查合并为同源 POST，不带自动或手动标志", async () => {
  const { request, checkShopItem } = await setup();
  expect(
    await Promise.all([checkShopItem("cn", item, board), checkShopItem("cn", item, board)]),
  ).toMatchObject([{ offers: [] }, { offers: [] }]);
  expect(request).toHaveBeenCalledOnce();
  expect(request).toHaveBeenCalledWith(
    "/api/market/v1/cn/clothing/60786/refresh?version=v1",
    expect.objectContaining({ method: "POST", cache: "no-store" }),
  );
});

test("近期有五名带码玩家时跳过网站单查请求，到达有效期后再查询", async () => {
  const { request, clock, checkShopItem } = await setup();
  const items = [
    {
      itemId: item.id,
      publisherCount: 10,
      withCodeCount: 5,
      enoughCodesUntil: new Date(now + 1000).toISOString(),
    },
  ];
  expect(await checkShopItem("cn", item, { ...board, items })).toBe(200);
  expect(request).not.toHaveBeenCalled();
  clock.mockReturnValue(now + 1000);
  expect(await checkShopItem("cn", item, { ...board, items }, true)).toMatchObject({ offers: [] });
  expect(request).toHaveBeenCalledWith(
    "/api/market/v1/cn/clothing/60786/refresh?version=v1&onlyWithCode=true",
    expect.objectContaining({ method: "POST" }),
  );
});

test("重复打开时复用本批空结果，满 15 分钟才再次单查", async () => {
  const { request, checkShopItem, clock } = await setup();
  const checkedAt = { [item.id]: new Date(now - 15 * 60_000 + 1).toISOString() };
  const cached = { ...board, checkedAt };
  expect(await checkShopItem("cn", item, cached)).toBe(200);
  expect(request).not.toHaveBeenCalled();
  clock.mockReturnValue(now + 1);
  expect(await checkShopItem("cn", item, cached)).toMatchObject({ item: null, offers: [] });
  expect(request).toHaveBeenCalledOnce();
});

test("菜市、采集暂停和已过期的商店不会向服务端发起补采", async () => {
  const { request, checkShopItem } = await setup();
  expect(await checkShopItem("cn", { ...item, category: "crops" }, board)).toBe(503);
  expect(await checkShopItem("cn", item, { ...board, canRefresh: false })).toBe(503);
  expect(await checkShopItem("cn", item, { ...board, endsAt: board.updatedAt })).toBe(409);
  expect(request).not.toHaveBeenCalled();
});

test("单查被限流或网络失败不会伪造空结果，拒绝晚到的响应", async () => {
  const { request, checkShopItem, clock } = await setup();
  request.mockResolvedValueOnce(new Response(null, { status: 429 }));
  expect(await checkShopItem("cn", item, board)).toBe(429);
  request.mockRejectedValueOnce(new Error("offline"));
  expect(await checkShopItem("cn", item, board)).toBe(503);
  const result = checkShopItem("cn", item, board);
  clock.mockReturnValue(Date.parse(board.endsAt));
  expect(await result).toBe(409);
});
