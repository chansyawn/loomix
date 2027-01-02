import { expect, test, vi } from "vite-plus/test";
import { marketCron } from "@loomix/schema/market";
import { collectMarket, fetchMarket } from "./service.ts";

function environment() {
  const pool = {
    fetch: vi.fn(async () => new Response("ok")),
    update: vi.fn(async () => {}),
  };
  return { pool, ACCOUNTS: { getByName: vi.fn().mockReturnValue(pool) } };
}

test("网站绑定只接受报价与补采，管理路径和非法参数不会访问账号池", async () => {
  const env = environment();
  const request = (path: string, method = "GET") =>
    fetchMarket(new Request("https://market.internal" + path, { method }), env);

  for (const path of [
    "/",
    "/market",
    "/api/me",
    "/api/market/accounts",
    "/api/market/accounts/x/verify",
  ]) {
    for (const method of ["GET", "POST", "DELETE"]) {
      expect((await request(path, method)).status).toBe(404);
    }
  }
  expect((await request("/api/market/v1/cn/crops?other=value")).status).toBe(400);
  expect(env.ACCOUNTS.getByName).not.toHaveBeenCalled();
  expect((await request("/api/market/v1/cn/crops")).status).toBe(200);
  expect((await request("/api/market/v1/asia/furniture/9/refresh?version=v", "POST")).status).toBe(
    200,
  );
  expect(env.ACCOUNTS.getByName.mock.calls).toEqual([["pool-cn"], ["pool-global"]]);
  env.pool.fetch.mockRejectedValueOnce(new Error("private"));
  const response = await request("/api/market/v1/europe/shop");
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ code: "unavailable" });
});

test("定时任务仅接受配置的周期，某个平台失败时另一个平台仍会执行", async () => {
  const env = environment();
  const event = { cron: marketCron, scheduledTime: Date.now(), noRetry() {} };
  await expect(collectMarket({ ...event, cron: "* * * * *" }, env)).rejects.toThrow("配置不一致");
  expect(env.ACCOUNTS.getByName).not.toHaveBeenCalled();
  env.pool.update.mockRejectedValueOnce(new Error("private"));
  await expect(collectMarket(event, env)).rejects.toThrow("市集采集任务未完成");
  expect(env.pool.update.mock.calls).toEqual([
    ["cn", event.scheduledTime],
    ["global", event.scheduledTime],
  ]);
  await collectMarket(event, env);
  expect(env.pool.update).toHaveBeenCalledTimes(4);
});
