import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { experimental_readRawConfig } from "wrangler";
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
    await writeFile(source, "LOOMIX_DEV_RESOURCES=local\nLOOMIX_DEV_MARKET=live\n");
    await expect(setupWorktree(root, dir)).rejects.toThrow("MARKET_KEY");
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

test("生产采集周期与本地调度一致，预览隔离生产绑定，网关等待时间覆盖限流窗口", () => {
  function wrangler(app: string) {
    const config = fileURLToPath(new URL(`../../${app}/wrangler.jsonc`, import.meta.url));
    return experimental_readRawConfig({ config }).rawConfig;
  }
  const services = wrangler("services");
  expect(services).toMatchObject({
    name: "loomix-services",
    main: "src/index.ts",
    workers_dev: false,
    preview_urls: false,
    routes: [{ pattern: "admin.loomix.fun", custom_domain: true }],
    assets: { binding: "ASSETS", run_worker_first: true },
    durable_objects: { bindings: [{ name: "ACCOUNTS", class_name: "MarketAccount" }] },
    vars: { MARKET_MODE: "live" },
    secrets: { required: ["MARKET_KEY"] },
    triggers: { crons: [marketCron] },
  });
  expect(services.services).toBeUndefined();
  const website = wrangler("website");
  expect(website.services).toEqual([
    { binding: "MARKET", service: services.name, entrypoint: "Market" },
  ]);
  expect(website).toMatchObject({
    previews: { services: [], ratelimits: [] },
    ratelimits: [
      { name: "MARKET_READ_LIMIT", simple: { period: 60 } },
      { name: "MARKET_REFRESH_LIMIT", simple: { period: 60 } },
    ],
  });
});

test("开发模式必须显式指定，真实模式只需要加密密钥", async () => {
  const dir = await mkdtemp(join(tmpdir(), "market-test-"));
  try {
    const file = join(dir, ".dev.vars");
    for (const mode of [undefined, "", "worker", "staging"])
      await expect(developmentMarket(mode, file)).rejects.toThrow("LOOMIX_DEV_MARKET");
    await expect(developmentMarket("demo", file)).resolves.toEqual({ mode: "demo", secrets: [] });
    await expect(developmentMarket("live", file)).rejects.toThrow("MARKET_KEY");
    await writeFile(file, "MARKET_KEY=" + btoa("test"));
    await expect(developmentMarket("live", file)).rejects.toThrow("无效");
    await writeFile(file, "MARKET_KEY=" + btoa("x".repeat(32)));
    await expect(developmentMarket("live", file)).resolves.toEqual({
      mode: "live",
      secrets: ["MARKET_KEY"],
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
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
