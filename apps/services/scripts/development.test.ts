import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { unstable_readConfig } from "wrangler";
import { marketCron } from "@loomix/schema/market";
import { readEnvironment } from "@loomix/resources/environment";
import { setupWorktree } from "../../../scripts/t3-setup.ts";
import { accountSession } from "../src/market/account.ts";
import { developmentMarket } from "./development.ts";

test("初始化只带入开发配置，保留已有工作区，不复制凭据或跟随软链", async () => {
  const dir = await mkdtemp(join(tmpdir(), "loomix-worktree-"));
  const root = join(dir, "workspace");
  const env = join(root, ".env");
  const source = join(dir, ".env");
  try {
    await mkdir(root);
    const defaults = "LOOMIX_DEV_RESOURCES=published\nLOOMIX_DEV_MARKET=demo\n";
    await writeFile(join(root, ".env.example"), defaults);
    await expect(setupWorktree(root, dir)).resolves.toBe("published");
    const initial = await readFile(env, "utf8");
    await writeFile(source, "LOOMIX_DEV_RESOURCES=local\n");
    await setupWorktree(root, dir);
    expect(await readFile(env, "utf8")).toBe(initial);
    await rm(env);
    await expect(setupWorktree(root, dir)).rejects.toThrow("LOOMIX_DEV_MARKET");
    const live = "LOOMIX_DEV_RESOURCES=local\nLOOMIX_DEV_MARKET=live\n";
    const sourceKey = btoa("a".repeat(32));
    await writeFile(source, live + "MARKET_COOKIE_KEY=" + sourceKey);
    await expect(setupWorktree(root, dir)).resolves.toBe("local");
    const localKey = readEnvironment(env).MARKET_COOKIE_KEY;
    expect(localKey).not.toBe(sourceKey);
    expect(atob(localKey!)).toHaveLength(32);
    await setupWorktree(root, dir);
    expect(readEnvironment(env).MARKET_COOKIE_KEY).toBe(localKey);
    await writeFile(env, live);
    await expect(setupWorktree(root, dir)).rejects.toThrow("MARKET_COOKIE_KEY");
    expect(await readFile(env, "utf8")).toBe(live);
    await rm(env);
    await writeFile(
      source,
      defaults + "LOOMIX_DATA_ROOT='/tmp/test #data'\nSENTRY_AUTH_TOKEN=private\n",
    );
    await setupWorktree(root, dir);
    expect(readEnvironment(env)).toEqual({
      LOOMIX_DEV_RESOURCES: "published",
      LOOMIX_DEV_MARKET: "demo",
      LOOMIX_DATA_ROOT: "/tmp/test #data",
    });
    await rm(env);
    await symlink(source, env);
    await expect(setupWorktree(root, dir)).rejects.toThrow("普通文件");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("正式与预发布的采集周期、访问入口和限流相同，绑定与命名空间互相隔离", () => {
  function wrangler(app: string, env?: string) {
    const config = fileURLToPath(new URL(`../../${app}/wrangler.jsonc`, import.meta.url));
    return unstable_readConfig({ config, env });
  }
  const namespaces = new Set<string>();
  for (const env of [undefined, "staging"]) {
    const suffix = env ? "-staging" : "";
    const host = env ? "staging.loomix.fun" : "loomix.fun";
    const services = wrangler("services", env);
    expect(services.main).toMatch(/src\/index\.ts$/);
    expect(services).toMatchObject({
      name: "loomix-services" + suffix,
      workers_dev: false,
      preview_urls: false,
      assets: { binding: "ASSETS", run_worker_first: true },
      vars: { MARKET_MODE: "live", ADMIN_ORIGIN: "https://admin." + host },
      secrets: { required: ["MARKET_COOKIE_KEY"] },
      triggers: { crons: [marketCron] },
      migrations: [{ tag: "v1", new_sqlite_classes: ["MarketAccount"] }],
      services: [],
    });
    expect(services.durable_objects.bindings).toEqual([
      { name: "ACCOUNTS", class_name: "MarketAccount" },
    ]);
    const website = wrangler("website", env);
    expect(website.name).toBe("loomix-website" + suffix);
    expect(website.services).toEqual([
      { binding: "MARKET", service: services.name, entrypoint: "Market" },
    ]);
    expect(website).toMatchObject({
      preview_urls: false,
      previews: { services: [], ratelimits: [] },
      ratelimits: [
        { name: "MARKET_READ_LIMIT", simple: { limit: 60, period: 60 } },
        { name: "MARKET_REFRESH_LIMIT", simple: { limit: 6, period: 60 } },
      ],
    });
    expect(website.workers_dev).toBe(false);
    for (const worker of [website, services]) {
      expect(worker.routes ?? []).toHaveLength(0);
      expect(worker.route).toBeUndefined();
    }
    for (const binding of website.ratelimits) namespaces.add(binding.namespace_id);
  }
  expect(namespaces.size).toBe(4);
});

test("开发模式只使用显式配置，演示模式忽略密钥", async () => {
  for (const mode of [undefined, "", "worker", "staging"])
    await expect(developmentMarket({ LOOMIX_DEV_MARKET: mode })).rejects.toThrow(
      "LOOMIX_DEV_MARKET",
    );
  await expect(
    developmentMarket({ LOOMIX_DEV_MARKET: "demo", MARKET_COOKIE_KEY: "unused" }),
  ).resolves.toEqual({ mode: "demo" });
  const live = { LOOMIX_DEV_MARKET: "live" };
  await expect(developmentMarket(live)).rejects.toThrow("MARKET_COOKIE_KEY");
  await expect(developmentMarket({ ...live, MARKET_COOKIE_KEY: btoa("test") })).rejects.toThrow(
    "无效",
  );
  const key = btoa("x".repeat(32));
  await expect(
    developmentMarket({ ...live, MARKET_COOKIE_KEY: key, SENTRY_AUTH_TOKEN: "ignored" }),
  ).resolves.toEqual({ mode: "live", key });
});

test("只保留单行 Cookie 中允许的登录字段", () => {
  const raw = "ignored=not-needed; cookie_token_v2=test-value";
  expect(accountSession("cn", raw)).toMatchObject([
    { name: "cookie_token_v2", value: "test-value" },
  ]);
  for (const input of [
    "Cookie: " + raw,
    JSON.stringify({ cookie: raw }),
    "x=1\n" + raw,
    "no=token",
  ])
    expect(() => accountSession("cn", input)).toThrow();
});
