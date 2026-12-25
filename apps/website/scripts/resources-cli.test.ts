import { writeFixture } from "../../../tools/resources/tests/fixture.ts";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vite-plus/test";
import {
  websiteViewLocales,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "@loomix/schema/website-resources";
import { staticViewPaths } from "@loomix/schema/website-resources";

const cli = fileURLToPath(new URL("./resources-cli.ts", import.meta.url));
const env = { ...process.env };
delete env.CLOUDFLARE_ACCOUNT_ID;
delete env.R2_ASSETS_ACCESS_KEY_ID;
delete env.R2_ASSETS_SECRET_ACCESS_KEY;

test("帮助列出全部子命令且无需凭证", () => {
  const result = spawnSync(process.execPath, [cli, "--help"], { env, encoding: "utf8" });
  expect(result.status, result.stderr).toBe(0);
  for (const command of ["publish", "verify", "list", "gc", "upload"])
    expect(result.stdout).toContain(`vp run resources ${command}`);
  expect(result.stdout).not.toContain("--no-cache");
  expect(result.stdout).toContain("--jobs");
  expect(result.stderr).toBe("");
});

test("dry run from another directory returns only JSON without credentials or progress", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-cli-"));
  try {
    await writeFixture(directory, 0);
    const result = spawnSync(
      process.execPath,
      [cli, "upload", "--content", directory, "--bucket", "alternate", "--jobs", "8", "--dry-run"],
      { cwd: tmpdir(), env, encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      releaseId: expect.stringMatching(
        new RegExp(`^\\d{8}-gtest-f${WEBSITE_RESOURCE_FORMAT_VERSION}-r001$`),
      ),
      imageFileCount: 0,
      videoFileCount: 0,
      documentCount: (staticViewPaths.length + 2) * websiteViewLocales.length + 3,
      manifestSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
      dryRun: true,
      reserved: false,
    });
    expect(result.stderr).toBe("");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test.each([
  [["publish", "--jobs", "0", "--dry-run"], "--jobs"],
  [["upload", "--jobs", "1.5", "--dry-run"], "--jobs"],
  [["publish", "--jobs", "9007199254740992"], "--jobs"],
  [["verify", "--jobs", "8"], "--jobs"],
  [["upload", "--release", "manual", "--dry-run"], "--release"],
  [["publish", "--content", "custom"], "--content"],
  [["verify", "--local", "--url", "https://example.test/releases/demo/"], "互斥"],
  [["list", "--apply", "wrong"], "--apply"],
  [["unknown"], "未知资源命令"],
])("拒绝无效命令参数 %j", (args, message) => {
  const result = spawnSync(process.execPath, [cli, ...args], {
    env,
    encoding: "utf8",
  });
  expect(result.status).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr).toContain(message);
});
