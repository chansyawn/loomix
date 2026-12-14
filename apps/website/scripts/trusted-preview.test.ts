import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vite-plus/test";
import { stagePreview, verifyPreviewIdentity } from "./trusted-preview.ts";

const repository = "example/site";
const repo = { full_name: repository };
const build = {
  pr: "12",
  pr_head_sha: "a".repeat(40),
  build_sha: "b".repeat(40),
  run_id: "34",
  run_attempt: "2",
};
const run = {
  id: 34,
  run_attempt: 2,
  event: "pull_request",
  path: ".github/workflows/preview-website.yml",
  conclusion: "success",
  repository: repo,
  head_repository: repo,
  head_sha: build.pr_head_sha,
  head_branch: "feature",
};
const pull = {
  number: 12,
  state: "open",
  head: { repo, ref: "feature", sha: build.pr_head_sha },
  base: { repo, ref: "master" },
  merge_commit_sha: build.build_sha,
};

test("接受同仓库当前 PR 的成功构建", () => {
  verifyPreviewIdentity(build, run, pull, repository);
});

test.each([
  { id: 35 },
  { run_attempt: 3 },
  { event: "push" },
  { path: ".github/workflows/other.yml" },
  { conclusion: "failure" },
  { head_repository: { full_name: "fork/site" } },
  { head_sha: build.build_sha },
  { head_branch: "other" },
])("拒绝来源不符的构建 %j", (change) => {
  expect(() => verifyPreviewIdentity(build, { ...run, ...change }, pull, repository)).toThrow();
});

test.each([
  { number: 13 },
  { state: "closed" },
  { head: { ...pull.head, sha: "c".repeat(40) } },
  { base: { repo, ref: "other" } },
  { merge_commit_sha: "c".repeat(40) },
])("拒绝已失效的 PR 产物 %j", (change) => {
  expect(() => verifyPreviewIdentity(build, run, { ...pull, ...change }, repository)).toThrow();
});

const directories: string[] = [];
afterEach(async () => {
  for (const root of directories.splice(0)) await rm(root, { recursive: true, force: true });
});

async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), "loomix-preview-"));
  directories.push(root);
  for (const directory of ["client", "server", "source-maps/assets"])
    await mkdir(path.join(root, directory), { recursive: true });
  await writeFile(path.join(root, "server/index.js"), "throw new Error()");
  await writeFile(
    path.join(root, "server/wrangler.json"),
    '{"name":"other","build":{"command":"bad"}}',
  );
  await writeFile(path.join(root, "client/logo.png"), "image");
  return { root, target: path.join(root, "verified") };
}

test("只使用可信配置并保留候选 Worker 文件", async () => {
  const { root, target } = await fixture();
  await stagePreview(root, target);
  const config: unknown = JSON.parse(
    await readFile(path.join(target, "server/wrangler.json"), "utf8"),
  );
  expect(config).toMatchObject({ name: "loomix-website", no_bundle: true, main: "index.js" });
  expect(config).not.toHaveProperty("build");
  expect(await readFile(path.join(target, "server/index.js"), "utf8")).toBe("throw new Error()");
});

test.each([
  "server/package.json",
  "server/.env",
  "client/entry.js.map",
  "source-maps/.sentryclirc",
])("拒绝候选文件 %s", async (file) => {
  const { root, target } = await fixture();
  await writeFile(path.join(root, file), "");
  await expect(stagePreview(root, target)).rejects.toThrow("不支持的文件");
});

test("拒绝预览产物中的符号链接", async () => {
  const { root, target } = await fixture();
  await symlink("../server/index.js", path.join(root, "client/link"));
  await expect(stagePreview(root, target)).rejects.toThrow("普通文件");
});
