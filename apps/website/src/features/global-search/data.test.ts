import { expect, test, vi } from "vite-plus/test";
import { loadSearchRows } from "./data";

test("搜索直接加载派生索引，失败后可重试", async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json([{ kind: "item", itemKind: "material", id: 1, name: "木材" }]),
    );
  await expect(loadSearchRows(request)).rejects.toThrow("503");
  await expect(loadSearchRows(request)).resolves.toContainEqual(
    expect.objectContaining({ target: expect.objectContaining({ kind: "item", id: 1 }) }),
  );
  expect(request.mock.calls).toEqual([
    [expect.stringMatching(/\/zh-CN\/search-index\.json$/)],
    [expect.stringMatching(/\/zh-CN\/search-index\.json$/)],
  ]);
});
