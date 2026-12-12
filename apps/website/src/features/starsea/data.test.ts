import { expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { loadStarseaList } from "./data";

test("星海列表只读取星海派生文档", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  await expect(loadStarseaList(request)).resolves.toEqual({ regions: [], islets: [] });
  expect(request).toHaveBeenCalledTimes(1);
  const input = request.mock.calls[0]![0];
  expect(input instanceof Request ? input.url : input.toString()).toMatch(
    /\/starsea\/index\.json$/,
  );
});
