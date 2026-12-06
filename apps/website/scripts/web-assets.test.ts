import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { previewAssetBase, previewWebBuild } from "./web-build";
import { uploadWebAssets, webAssetManifest } from "./web-assets";

const identity = { pr: "12", sha: "a".repeat(40), run: "1", attempt: "2" };
const build = previewWebBuild(identity);
const origin = "https://pr-12.preview.loomix.fun";
let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "loomix-web-assets-"));
  await writeFile(path.join(directory, "index-abcd.js"), "abc");
});
afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

test("预览目录绑定完整构建身份和尾斜杠，正式站保持同源", () => {
  expect(build.prefix).toBe(`web/preview/pr-12/${identity.sha}-1-2/`);
  expect(previewAssetBase({})).toBe("/");
  expect(() => previewWebBuild({ ...identity, attempt: "2/../" })).toThrow();
  expect(() => previewAssetBase({ R2_WEB_PREVIEW: "true" })).toThrow();
});

test("源码映射和链接不能进入公开清单", async () => {
  const map = path.join(directory, "extra-abcd.js.map");
  await writeFile(map, "{}");
  await expect(webAssetManifest(directory)).rejects.toThrow("Unexpected web asset");
  await rm(map);
  await symlink("index-abcd.js", path.join(directory, "linked-abcd.js"));
  await expect(webAssetManifest(directory)).rejects.toThrow("regular file");
});

test("重复上传先核对已有字节与元数据，公网验证成功才封存", async () => {
  const store = { tryReserve: vi.fn(async () => false), verify: vi.fn(), put: vi.fn() };
  await expect(
    uploadWebAssets(directory, build, store, origin, async () => new Response("abc")),
  ).rejects.toThrow("Public web asset");
  expect(store.tryReserve).toHaveBeenCalledTimes(1);
  await uploadWebAssets(
    directory,
    build,
    store,
    origin,
    async () =>
      new Response("abc", {
        headers: {
          "Content-Type": "text/javascript",
          "Access-Control-Allow-Origin": origin,
        },
      }),
  );
  expect(store.verify).toHaveBeenLastCalledWith(
    `${build.prefix}_complete.json`,
    expect.any(Number),
    expect.any(String),
    { contentType: "application/json", cacheControl: "no-store" },
  );
  store.verify.mockRejectedValueOnce(new Error("metadata mismatch"));
  await expect(uploadWebAssets(directory, build, store, origin)).rejects.toThrow(
    "metadata mismatch",
  );
});
