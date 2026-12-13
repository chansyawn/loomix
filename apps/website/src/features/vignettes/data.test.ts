import { isNotFound } from "@tanstack/react-router";
import { expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { loadVignetteDetail, loadVignetteList } from "./data";

test("小栖地列表只请求一份派生文档", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  await expect(loadVignetteList(request)).resolves.toEqual([]);
  expect(request).toHaveBeenCalledExactlyOnceWith(
    expect.stringMatching(/\/vignettes\/index\.json$/),
  );
});

test("非法及未收录的小栖地进入未找到状态", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  await expect(loadVignetteDetail("01", request)).rejects.toSatisfy(isNotFound);
  expect(request).not.toHaveBeenCalled();
  await expect(loadVignetteDetail("1", request)).rejects.toSatisfy(isNotFound);
  expect(request).toHaveBeenCalledExactlyOnceWith(
    expect.stringMatching(/\/vignettes\/details\/1\.json$/),
  );
});

test("损坏的派生文档拒绝加载", async () => {
  const request: typeof fetch = async () => Response.json({});
  await expect(loadVignetteList(request)).rejects.toThrow();
});
