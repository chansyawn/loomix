import { expect, test, vi } from "vite-plus/test";
import { loadSearchRows, searchImage } from "./data";

test("搜索缩略图按类型区分同号目标，缺少卡面时使用解锁物品", () => {
  const card = { kind: "card", cardKind: "inspoCard", id: 2, targetId: 1, name: "椅子" } as const;
  const images = { "item/1": "chair", "collection/1": "series" };
  expect(searchImage(images, card)).toBe("chair");
  expect(searchImage({ ...images, "item/2": "card" }, card)).toBe("card");
  expect(searchImage(images, { kind: "flowerSeries", id: 1, name: "百合" })).toBe("series");
  expect(searchImage(images, { kind: "neighbor", id: 1, name: "蛮蛮" })).toBeNull();
});

test("搜索直接加载派生索引，失败后可重试并复用结果", async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json([{ kind: "item", itemKind: "material", id: 1, name: "木材" }]),
    );
  vi.stubGlobal("fetch", request);
  try {
    await expect(loadSearchRows()).rejects.toThrow("503");
    const rows = await loadSearchRows();
    expect(rows).toContainEqual(
      expect.objectContaining({ target: expect.objectContaining({ kind: "item", id: 1 }) }),
    );
    await expect(loadSearchRows()).resolves.toBe(rows);
    expect(request.mock.calls).toEqual([
      [expect.stringMatching(/\/search-index\.json$/)],
      [expect.stringMatching(/\/search-index\.json$/)],
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});
