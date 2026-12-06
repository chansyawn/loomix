import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { prepare, retainAssets } from "./retain-production-assets.ts";

const directoryList: string[] = [];
const filename = "route-12345678.js";
const bytes = "export default 1";
const old = { sha256: createHash("sha256").update(bytes).digest("hex"), build: "42-2" };

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await Promise.all(
    directoryList.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

test("旧分包从替换时开始保留，连续发布和重试不延长已开始的窗口", () => {
  const replaced = 1_800_000_000_000;
  const retired = retainAssets({}, { [filename]: old }, replaced);
  const expiry = retired[filename].expiresAt!;
  expect(expiry).toBeGreaterThanOrEqual(replaced + 7 * 86_400_000);
  expect(retainAssets({}, retired, expiry - 1)).toEqual(retired);
  expect(retainAssets({}, retired, expiry)).toEqual({});
  expect(retainAssets({ [filename]: old }, retired, expiry)).toEqual({ [filename]: old });
  expect(() =>
    retainAssets({ [filename]: { ...old, sha256: "different" } }, retired, replaced),
  ).toThrow("Conflicting asset");
});

async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-retention-test-"));
  directoryList.push(directory);
  const client = pathToFileURL(`${directory}/`);
  await mkdir(new URL("assets/", client));
  await writeFile(new URL("assets/new-12345678.js", client), "new");
  vi.stubEnv("GITHUB_RUN_ID", "50");
  vi.stubEnv("GITHUB_RUN_ATTEMPT", "1");
  vi.stubEnv("PATH", directory);
  return client;
}

test("首次发布仅记录本次构建", async () => {
  const client = await fixture();
  vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
  await prepare(client);
  expect(JSON.parse(await readFile(new URL("production-assets.json", client), "utf8"))).toEqual({
    "new-12345678.js": { build: "50-1", sha256: createHash("sha256").update("new").digest("hex") },
  });
});

test.each(["archive", "expired", "corrupt"])("恢复旧文件并核对原始字节：%s", async (mode) => {
  const client = await fixture();
  if (mode === "archive") {
    await writeFile(
      new URL("gh", client),
      `#!/bin/sh
test "$1 $2 $3 $4 $5 $6" = "run download 42 --name production-assets-42-2 --dir" || exit 1
/bin/mkdir -p "$7/assets"
printf 'export default 1' > "$7/assets/${filename}"
`,
      { mode: 0o755 },
    );
  }
  const request = vi.fn(async (url: URL) => {
    if (url.pathname === "/production-assets.json") return Response.json({ [filename]: old });
    expect(url.pathname).toBe(`/assets/${filename}`);
    return new Response(mode === "corrupt" ? "wrong" : bytes);
  });
  vi.stubGlobal("fetch", request);
  if (mode === "corrupt") {
    await expect(prepare(client)).rejects.toThrow("Invalid archived bytes");
    return;
  }
  await prepare(client);
  expect(request).toHaveBeenCalledTimes(mode === "archive" ? 1 : 2);
  expect(await readFile(new URL(`assets/${filename}`, client), "utf8")).toBe(bytes);
});
