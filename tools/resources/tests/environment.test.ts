import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { readEnvironment } from "../src/environment.ts";

afterEach(() => vi.unstubAllEnvs());

test("仅解析指定文件，不合并或改写进程变量", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "loomix-env-"));
  try {
    const file = path.join(root, ".env");
    vi.stubEnv("LOOMIX_DATA_ROOT", "shell");
    expect(readEnvironment(file)).toEqual({});
    await writeFile(file, 'LOOMIX_DATA_ROOT="/shared dir"\n');
    await writeFile(`${file}.local`, "LOOMIX_DATA_ROOT=override\n");
    expect(readEnvironment(file)).toEqual({ LOOMIX_DATA_ROOT: "/shared dir" });
    expect(process.env.LOOMIX_DATA_ROOT).toBe("shell");
    expect(() => readEnvironment(root)).toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("环境模板列出本地和 CI 手填项，凭证留空", async () => {
  const template = new URL("../../../.env.example", import.meta.url);
  expect(readEnvironment(template)).toEqual({
    LOOMIX_DEV_RESOURCES: "published",
    LOOMIX_DEV_MARKET: "demo",
    LOOMIX_DATA_ROOT: "",
    CLOUDFLARE_ACCOUNT_ID: "",
    CLOUDFLARE_ZONE_ID: "",
    CLOUDFLARE_DIAGNOSTICS_TOKEN: "",
    CLOUDFLARE_API_TOKEN: "",
    R2_ASSETS_ACCESS_KEY_ID: "",
    R2_ASSETS_SECRET_ACCESS_KEY: "",
    SENTRY_DSN: "",
    SENTRY_PREVIEW_DSN: "",
    SENTRY_AUTH_TOKEN: "",
  });
  expect(await readFile(template, "utf8")).not.toContain("GITHUB_TOKEN");
});
