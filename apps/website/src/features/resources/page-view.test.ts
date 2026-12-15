import { afterEach, expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { hydratePageViews, loadPageView, pageViewAdapter, PageView } from "./page-view";

afterEach(() => vi.unstubAllGlobals());

test("首屏只传递资料路径，水合与后续导航共享完整文档", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  vi.stubGlobal("fetch", request);
  const server = new PageView("starsea/index", { regions: [], islets: [] });
  expect(pageViewAdapter.test(server)).toBe(true);
  expect(pageViewAdapter.test(server.data)).toBe(false);
  const path = pageViewAdapter.toSerializable(server);
  expect(path).toBe("starsea/index");
  const client = pageViewAdapter.fromSerializable(path);
  await hydratePageViews();
  expect(client.data).toEqual(server.data);
  expect((await loadPageView(path)).data).toBe(client.data);
  expect(request).toHaveBeenCalledTimes(1);
});

test("资料加载失败交给页面处理，重试重新请求", async () => {
  const request = vi
    .fn(fixtureRequest(catalogFixture()))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", request);
  const view = pageViewAdapter.fromSerializable("vignettes/index");
  await hydratePageViews();
  expect(() => view.data).toThrow("503");
  expect((await loadPageView(view.path)).data).toEqual([]);
  expect(request).toHaveBeenCalledTimes(2);
});
