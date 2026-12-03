import { isNotFound } from "@tanstack/react-router";
import { expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { loadSearchRows } from "@/features/global-search/data";
import { loadNeighborDetail } from "@/features/neighbors/data";
import { neighborFixture } from "@/features/neighbors/fixture";
import { loadCatalogEntry } from "@/features/omnidex/entry-detail/entry-request";
import { loadStarseaList } from "@/features/starsea/data";
import { readDetail, readPage } from "./reader";

test("列表、地点与搜索各自读取一个页面文件", async () => {
  const { database: neighbors, gameplayTags } = neighborFixture();
  const { catalog } = catalogFixture();
  catalog.items.push({
    kind: "material",
    id: 42,
    name: "木材",
    image: null,
    description: null,
    quality: null,
    acquisitionHints: null,
    tagIds: [],
  });
  const request = vi.fn(fixtureRequest({ catalog, neighbors, gameplayTags }));
  await expect(readPage("lists/furniture", request)).resolves.toMatchObject({
    items: [],
    sets: [],
  });
  await expect(loadCatalogEntry("42", request)).resolves.toMatchObject({
    record: { id: 42, name: "木材" },
  });
  await expect(loadStarseaList(request)).resolves.toEqual({ regions: [], islets: [] });
  await expect(loadNeighborDetail("1", request)).resolves.toMatchObject({
    neighbor: { name: "蛮蛮" },
    islets: { islets: [], unconfirmedRegions: [] },
    vignettes: [],
  });
  await expect(loadSearchRows(request)).resolves.toEqual(expect.any(Array));
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    "/resources/zh-CN/lists/furniture.json",
    "/resources/zh-CN/details/catalog/42.json",
    "/resources/zh-CN/lists/starsea.json",
    "/resources/zh-CN/details/neighbors/1.json",
    "/resources/zh-CN/search-index.json",
  ]);
});

test("同一页面的并发读取合并，失败后可重试", async () => {
  const request = vi
    .fn(fixtureRequest(catalogFixture()))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const first = readPage("lists/furniture", request);
  const second = readPage("lists/furniture", request);
  expect(first).toBe(second);
  await expect(first).rejects.toThrow("503");
  await expect(readPage("lists/furniture", request)).resolves.toMatchObject({
    items: [],
    sets: [],
  });
  expect(request).toHaveBeenCalledTimes(2);
});

test("详情 404、列表 404 与损坏文档分别进入正确状态", async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => new Response(null, { status: 404 }));
  for (const id of ["0", "01", "1e2", "-1", "9007199254740992"])
    expect(() => readDetail("vignettes", id, request)).toThrow(
      expect.objectContaining({ isNotFound: true }),
    );
  expect(request).not.toHaveBeenCalled();
  await expect(readDetail("islets", "1", request)).rejects.toSatisfy(isNotFound);
  expect(request).toHaveBeenCalledExactlyOnceWith("/resources/zh-CN/details/islets/1.json");
  await expect(readPage("lists/starsea", request)).rejects.toThrow("404");
  request.mockResolvedValueOnce(Response.json({}));
  await expect(readPage("lists/vignettes", request)).rejects.toThrow();
});
