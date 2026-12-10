import { expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "../omnidex/data/fixture";
import { loadSearchRows } from "./data";

test("清单和索引可分别重试，命中同版缓存后只复核清单", async () => {
  const fixture = catalogFixture();
  fixture.catalog.items.push({
    kind: "material",
    id: 1,
    name: "木材",
    description: null,
    quality: null,
    image: null,
    tagIds: [],
    acquisitionHints: null,
  });
  const serve = fixtureRequest(fixture);
  let failManifest = true;
  let failIndex = true;
  const requested: string[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : input.toString();
    requested.push(url);
    if (url.endsWith("resource-manifest.json") && failManifest) {
      failManifest = false;
      return new Response(null, { status: 503 });
    }
    if (url.endsWith("search-index.json") && failIndex) {
      failIndex = false;
      return new Response("[]");
    }
    return serve(input, init);
  };
  await expect(loadSearchRows(request)).rejects.toThrow("manifest");
  await expect(loadSearchRows(request)).rejects.toThrow("integrity mismatch");
  const rows = await loadSearchRows(request);
  expect(rows.some((row) => row.target.kind === "item")).toBe(true);
  expect(await loadSearchRows(request)).toBe(rows);
  expect(requested.filter((url) => url.endsWith("search-index.json"))).toHaveLength(2);
  expect(requested.every((url) => /(?:search-index|resource-manifest)\.json$/.test(url))).toBe(
    true,
  );
});

test("派生格式直接加载搜索索引，失败后可以重试", async () => {
  vi.resetModules();
  vi.doMock("@/features/resources/views", () => ({
    websiteViews: { formatVersion: 1, locale: "zh-CN", gameVersion: "1.0.0" },
  }));
  try {
    const { loadSearchRows } = await import("./data");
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
  } finally {
    vi.doUnmock("@/features/resources/views");
    vi.resetModules();
  }
});
