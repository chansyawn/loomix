import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { accountSession } from "../src/account.ts";
import { developmentMarket } from "./development.ts";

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
