import {
  omnidexShardStarts,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "@loomix/schema/website-resources";
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { afterEach, expect, test, vi } from "vite-plus/test";
import {
  parseResourceAddressConfig,
  withResourceAddressConfig,
} from "../src/resource-address-config.ts";

const views = {
  manifestSha256: "a".repeat(64),
  formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
  locale: "zh-CN",
  gameVersion: "test",
  dataRevision: 1,
  resourceRevision: 1,
  omnidexShardStarts: omnidexShardStarts([]),
} as const;

const roots: string[] = [];
const original =
  JSON.stringify({ resourceBaseUrl: "https://assets.loomix.fun/releases/original/", ...views }) +
  "\n";
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), "loomix-resource-address-"));
  roots.push(root);
  const address = path.join(root, "apps/website/resource-address.json");
  const lock = path.join(root, "var/scratch/resources-publish.lock");
  await mkdir(path.dirname(address), { recursive: true });
  await writeFile(address, original);
  return { root, address, lock };
}

test("同一工作树内发布互斥，不删除其他进程持有的锁", async () => {
  const { root, lock } = await fixture();
  const action = vi.fn();
  await withResourceAddressConfig(root, async () => {
    const owner = await readFile(lock, "utf8");
    expect(JSON.parse(owner).pid).toBe(process.pid);
    await expect(withResourceAddressConfig(root, action)).rejects.toThrow(lock);
    expect(action).not.toHaveBeenCalled();
    expect(await readFile(lock, "utf8")).toBe(owner);
  });
  await expect(access(lock)).rejects.toThrow();
});

test("遇到遗留锁明确提示人工恢复，不自动抢锁", async () => {
  const { root, lock } = await fixture();
  await mkdir(path.dirname(lock), { recursive: true });
  await writeFile(lock, "stale");
  await expect(withResourceAddressConfig(root, async () => {})).rejects.toThrow(
    "确认原发布进程已结束",
  );
  expect(await readFile(lock, "utf8")).toBe("stale");
});

test("提交前出错保留原配置并清理锁", async () => {
  const { root, address, lock } = await fixture();
  await expect(
    withResourceAddressConfig(root, async () => {
      throw new Error("失败");
    }),
  ).rejects.toThrow("失败");
  expect(await readFile(address, "utf8")).toBe(original);
  await expect(access(lock)).rejects.toThrow();
  expect(await readdir(path.dirname(address))).toEqual(["resource-address.json"]);
});

test("发布可以替换旧语言清单，网站仅接受当前完整清单", async () => {
  const { root, address } = await fixture();
  const previous = {
    ...JSON.parse(original),
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION - 1,
    omnidexShardStarts: { en: [1] },
  };
  await writeFile(address, JSON.stringify(previous));
  expect(() => parseResourceAddressConfig(previous)).toThrow("请发布当前格式");
  expect(() =>
    parseResourceAddressConfig({ ...previous, formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION }),
  ).toThrow();
  await withResourceAddressConfig(root, (session) =>
    session.commit({ ...views, resourceBaseUrl: "https://assets.loomix.fun/releases/new/" }),
  );
  expect(
    parseResourceAddressConfig(JSON.parse(await readFile(address, "utf8"))).omnidexShardStarts,
  ).toEqual(views.omnidexShardStarts);
});

test("发布写入的分片索引符合仓库 JSON 格式", async () => {
  const { root, address } = await fixture();
  const binding = {
    resourceBaseUrl: "https://assets.loomix.fun/releases/new/",
    ...views,
    omnidexShardStarts: { ...views.omnidexShardStarts, en: [2, 10, 20] },
  };
  await withResourceAddressConfig(root, (session) => session.commit(binding));
  const content = await readFile(address, "utf8");
  expect(JSON.parse(content)).toEqual(binding);
  expect(content).toContain('"en": [2, 10, 20]');
});

test("原子替换成功后清理出错仍报告配置已更新", async () => {
  const { root, address, lock } = await fixture();
  const warn = vi.fn();
  const result = await withResourceAddressConfig(
    root,
    async (session) => {
      await session.commit({
        resourceBaseUrl: "https://assets.loomix.fun/releases/new/",
        ...views,
      });
      await rm(lock);
      await mkdir(lock);
      return "committed";
    },
    warn,
  );
  expect(result).toBe("committed");
  expect(JSON.parse(await readFile(address, "utf8"))).toEqual({
    resourceBaseUrl: "https://assets.loomix.fun/releases/new/",
    ...views,
  });
  expect(warn).toHaveBeenCalledWith(expect.stringContaining("网站资源地址配置已更新"));
  expect(await readdir(path.dirname(address))).toEqual(["resource-address.json"]);
});

test("拒绝无效原配置并释放发布锁", async () => {
  const { root, address, lock } = await fixture();
  const action = vi.fn();
  await writeFile(address, "{}");
  await expect(withResourceAddressConfig(root, action)).rejects.toThrow();
  expect(action).not.toHaveBeenCalled();
  expect(await readFile(address, "utf8")).toBe("{}");
  await expect(access(lock)).rejects.toThrow();
});
