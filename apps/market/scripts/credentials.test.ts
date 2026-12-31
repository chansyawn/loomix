import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { accountCookie, accountSettings } from "../src/account.ts";
import { developmentMarket, generateKey, readCredentials, saveCredentials } from "./credentials.ts";

test("测试账号单独保存，源配置必须显式指定，缺少凭据不回退演示", async () => {
  const dir = await mkdtemp(join(tmpdir(), "market-test-"));
  try {
    const file = join(dir, ".dev.vars");
    for (const mode of [undefined, "", "worker", "staging"])
      await expect(developmentMarket(mode, file)).rejects.toThrow("LOOMIX_DEV_MARKET");
    await expect(developmentMarket("live", file)).rejects.toThrow("至少一个");
    await expect(developmentMarket("demo", file)).resolves.toMatchObject({ secrets: [] });
    const credentials = { MARKET_GLOBAL: "cookie_token_v2=test-value; account_id_v2=7" };
    await saveCredentials(credentials, file);
    await expect(developmentMarket("live", file)).rejects.toThrow("MARKET_KEY");
    const both = { MARKET_KEY: generateKey(), MARKET_CN: "ltoken=sample", ...credentials };
    await saveCredentials(both, file);
    expect(readCredentials(file)).toEqual(both);
    if (process.platform !== "win32") expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect((await developmentMarket("demo", file)).secrets).toEqual([]);
    await expect(developmentMarket("live", file)).resolves.toMatchObject({
      accounts: ["cn", "global"],
    });
    await saveCredentials({ ...both, MARKET_CN: undefined }, file);
    await expect(developmentMarket("live", file)).resolves.toEqual({
      mode: "live",
      secrets: ["MARKET_KEY", "MARKET_GLOBAL"],
      accounts: ["global"],
    });
    await writeFile(file, "MARKET_MODE=demo\n");
    await expect(developmentMarket("live", file)).rejects.toThrow("仅用于");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("只接受原始 Cookie，账号和加密密钥独立决定指纹，拒绝旧 JSON 和意外输入", async () => {
  const raw = "ignored=not-needed; cookie_token_v2=test-value";
  expect(accountCookie("cn", raw)).toBe("cookie_token_v2=test-value");
  for (const input of [
    "Cookie: " + raw,
    JSON.stringify({ cookie: raw }),
    "x=1\n" + raw,
    "no=token",
  ])
    expect(() => accountCookie("cn", input)).toThrow();
  const env = { MARKET_MODE: "live", MARKET_CN: raw, MARKET_KEY: generateKey() };
  const cfg = await accountSettings(env, "cn");
  const first = await accountSettings({ ...env, MARKET_CN: "account_id=1; " + raw }, "cn");
  const second = await accountSettings({ ...env, MARKET_CN: raw + "; account_id=1" }, "cn");
  expect(first?.fingerprint).toBe(second?.fingerprint);
  expect(await accountSettings(env, "global")).toBeUndefined();
  expect((await accountSettings({ ...env, MARKET_CN: cfg!.cookie }, "cn"))?.fingerprint).toBe(
    cfg?.fingerprint,
  );
  expect((await accountSettings({ ...env, MARKET_CN: raw + "2" }, "cn"))?.fingerprint).not.toBe(
    cfg?.fingerprint,
  );
  expect(
    (await accountSettings({ ...env, MARKET_KEY: generateKey() }, "cn"))?.fingerprint,
  ).not.toBe(cfg?.fingerprint);
});
