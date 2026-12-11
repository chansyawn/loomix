import { expect, test, vi } from "vite-plus/test";
import { loadSearchRows } from "./data";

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
