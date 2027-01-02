import {
  omnidexShardStarts,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "@loomix/schema/website-resources";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { requireRemoteResources, resolveResourceConfig } from "../src/resource-config.ts";

let repository: string;
let website: string;
const binding = {
  resourceBaseUrl: "https://assets.loomix.fun/releases/test-r1/",
  manifestSha256: "a".repeat(64),
  formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
  locale: "zh-CN",
  gameVersion: "test",
  dataRevision: 2,
  resourceRevision: 3,
  publishedAt: "2026-12-13T15:25:58.000Z",
  omnidexShardStarts: omnidexShardStarts([]),
} as const;

beforeEach(() => {
  repository = mkdtempSync(path.join(os.tmpdir(), "loomix-resource-config-"));
  website = path.join(repository, "apps/website");
  mkdirSync(website, { recursive: true });
  writeFileSync(path.join(website, "resource-address.json"), JSON.stringify(binding));
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(repository, { recursive: true, force: true });
});

test("开发仅读取根 .env，生产固定使用发布绑定", () => {
  for (const file of [
    ".env.local",
    ".env.development",
    ".env.development.local",
    "apps/website/.env",
  ]) {
    writeFileSync(path.join(repository, file), "LOOMIX_DEV_RESOURCES=published");
  }
  vi.stubEnv("LOOMIX_DEV_RESOURCES", "published");
  vi.stubEnv("VITE_RESOURCE_BASE_URL", "resources/custom");
  expect(() => resolveResourceConfig("development", website)).toThrow("LOOMIX_DEV_RESOURCES");
  writeFileSync(path.join(repository, ".env"), "LOOMIX_DEV_RESOURCES=local");
  const local = resolveResourceConfig("development", website);
  expect(local).toEqual({
    source: "local",
    directory: path.join(repository, "resources/website"),
    resourceBaseUrl: "/resources/",
  });
  expect(() => requireRemoteResources(local)).toThrow("远程资源");
  expect(requireRemoteResources(resolveResourceConfig("production", website))).toEqual(binding);
});

test("开发代理沿用完整绑定，本地验收检查活动包", () => {
  writeFileSync(path.join(repository, ".env"), "LOOMIX_DEV_RESOURCES=published");
  const directory = path.join(repository, "resources/website");
  mkdirSync(directory, { recursive: true });
  const packageId = "e".repeat(64);
  writeFileSync(path.join(directory, "active.json"), JSON.stringify({ packageId }));
  expect(resolveResourceConfig("development", website)).toEqual({ source: "remote", ...binding });
  expect(resolveResourceConfig("local-resources", website)).toMatchObject({
    source: "local",
    packageId,
    directory: path.join(directory, "releases", packageId),
  });
});

test.each(["", "auto", "resources/custom", binding.resourceBaseUrl])(
  "开发拒绝未知资源来源 %j",
  (value) => {
    writeFileSync(path.join(repository, ".env"), `LOOMIX_DEV_RESOURCES=${value}`);
    expect(() => resolveResourceConfig("development", website)).toThrow("LOOMIX_DEV_RESOURCES");
  },
);
