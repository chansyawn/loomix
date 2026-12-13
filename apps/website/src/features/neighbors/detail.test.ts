import { expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { loadNeighborDetail } from "./detail";
import { neighborFixture } from "./fixture";

test("友邻详情的地点和小栖地随同一份文档加载", async () => {
  const { database: neighbors, gameplayTags } = neighborFixture();
  const { catalog } = catalogFixture();
  const request = vi.fn(fixtureRequest({ neighbors, catalog, gameplayTags }));
  const detail = await loadNeighborDetail("1", request);
  expect(detail.neighbor.name).toBe("蛮蛮");
  await expect(detail.readIslets()).resolves.toEqual({ islets: [], unconfirmedRegions: [] });
  await expect(detail.readVignettes()).resolves.toEqual([]);
  expect(request).toHaveBeenCalledExactlyOnceWith(
    expect.stringMatching(/\/neighbors\/details\/1\.json$/),
  );
});
