import { expect, test, vi } from "vite-plus/test";
import { ReleaseMarkerSchema, SHARED_MEDIA_LAYOUT } from "@loomix/schema/release";
import {
  staticViewPaths,
  viewFile,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_VIDEO_INVENTORY_FILE,
} from "@loomix/schema/website-resources";
import { applyCleanup, listReleases, planCleanup, runCleanup } from "../src/maintenance.ts";
import { sha256 } from "../src/files.ts";
import type { MaintenanceStore, StoredObject } from "../src/store.ts";
import { context, source } from "./fixture.ts";

const now = new Date("2026-11-20T00:00:00Z");
const old = new Date("2026-10-01T00:00:00Z");
const recent = new Date("2026-11-18T00:00:00Z");

function fixture() {
  const objects = new Map<string, StoredObject & { bytes: Uint8Array }>();
  const put = (key: string, bytes: Uint8Array, modified = old) =>
    objects.set(key, { key, bytes, modified, size: bytes.length });
  const json = (key: string, value: unknown, modified?: Date) =>
    put(key, Buffer.from(JSON.stringify(value)), modified);
  const image = (label: string, modified?: Date) => {
    const bytes = Buffer.from(label);
    const sha = sha256(bytes);
    const file = `assets/${sha}.webp`;
    const key = `images/${sha}.webp`;
    put(key, bytes, modified);
    return { file, key, sha256: sha };
  };
  const video = (label: string, modified?: Date) => {
    const bytes = Buffer.from(label);
    const hash = sha256(bytes);
    const key = `videos/${hash}.mp4`;
    put(key, bytes, modified);
    return {
      key,
      entry: {
        assetId: sha256(Buffer.from(`source-${label}`)),
        sha256: hash,
        bytes: bytes.length,
        width: 320,
        height: 180,
        durationMs: 1_000,
      },
    };
  };
  const store: MaintenanceStore = {
    list: async (prefix) => [...objects.values()].filter(({ key }) => key.startsWith(prefix)),
    read: async (key) => {
      const data = objects.get(key);
      if (!data) throw new Error(`找不到 ${key}`);
      return data.bytes;
    },
    remove: async (keys) => {
      for (const key of keys) objects.delete(key);
    },
  };
  const release = (
    id: string,
    images: ReturnType<typeof image>[],
    {
      format = "current",
      videos = [],
    }: {
      format?: "current" | "previous-views" | "legacy-manifest";
      videos?: ReturnType<typeof video>[];
    } = {},
  ) => {
    const prefix = `releases/${id}/`;
    const inventory = (file: string, rows: unknown[]) => {
      const bytes = Buffer.from(JSON.stringify(rows));
      put(`${prefix}${file}`, bytes);
      return { sha256: sha256(bytes), bytes: bytes.length };
    };
    const digest = inventory(
      WEBSITE_IMAGE_INVENTORY_FILE,
      images.map(({ sha256 }) => ({ sha256, bytes: 1, width: 1, height: 1 })),
    );
    const videoInventory =
      format === "current"
        ? inventory(
            WEBSITE_VIDEO_INVENTORY_FILE,
            videos.map(({ entry }) => entry),
          )
        : undefined;
    const manifest = Buffer.from(
      JSON.stringify({
        ...context,
        formatVersion: format === "previous-views" ? 47 : WEBSITE_RESOURCE_FORMAT_VERSION,
        source,
        languages: { "zh-CN": { dataset: digest, searchIndex: digest } },
        views: {
          ...(format === "previous-views" && { formatVersion: 1 }),
          files:
            format === "previous-views"
              ? [{ path: "zh-CN/topics/flowers.json", ...digest }]
              : staticViewPaths.map((kind) => ({
                  path: viewFile(context.locale, kind),
                  ...digest,
                })),
          imageInventory: digest,
          videoInventory,
        },
      }),
    );
    put(
      `${prefix}${format === "legacy-manifest" ? "release.json" : WEBSITE_RESOURCE_MANIFEST_FILE}`,
      manifest,
    );
    const marker = {
      release: id,
      manifestSha256: sha256(manifest),
      storageLayout: format === "current" ? SHARED_MEDIA_LAYOUT : "shared-images-v1",
    };
    json(`${prefix}_complete.json`, marker);
    json(`${prefix}_upload.json`, {});
    return marker;
  };
  return { store, objects, json, image, video, release };
}

test("清理指定版本和超龄孤儿，保留跨版本图片、占号和较新的对象", async () => {
  const { store, objects, json, image, release } = fixture();
  const shared = image("shared");
  const orphan = image("orphan");
  const retained = image("retained");
  const fresh = image("fresh", recent);
  release("live", [shared]);
  release("selected", [shared, orphan]);
  release("retained", [retained], { format: "previous-views" });
  json("releases/selected/_retired.json", { release: "selected" });
  json("releases/retained/_retired.json", { release: "retained" });
  json("releases/abandoned/_upload.json", {});
  json("releases/abandoned/resource-manifest.json", {});
  json("releases/unfinished/_upload.json", {});
  json("releases/unfinished/resource-manifest.json", {}, recent);
  json("images/other.json", {});
  json(orphan.file, {});

  const plan = await planCleanup(store, ["selected"], now);
  expect(plan.selectedReleases).toEqual(["selected"]);
  expect(plan.releasesToRemove).toEqual(["abandoned", "selected"]);
  expect(plan.orphanImages).toEqual([orphan.key]);
  expect(plan.completionMarkers).toEqual(["releases/selected/_complete.json"]);
  expect(plan.objectCount).toBe(7);
  expect(objects.has(orphan.key)).toBe(true);
  await applyCleanup(store, plan);

  expect(objects.has("releases/selected/_upload.json")).toBe(true);
  expect(objects.has("releases/selected/_retired.json")).toBe(false);
  expect(objects.has("releases/unfinished/resource-manifest.json")).toBe(true);
  expect(objects.has("images/other.json")).toBe(true);
  expect(objects.has(orphan.file)).toBe(true);
  expect(objects.has(retained.key)).toBe(true);
  expect(objects.has(shared.key)).toBe(true);
  expect(objects.has(fresh.key)).toBe(true);
  expect(objects.has(orphan.key)).toBe(false);
  expect((await planCleanup(store, ["selected"], now)).objectCount).toBe(0);
});

test("保留旧资源版本时拒绝清理，选中退役后保留新版共用的图片和旧版占号", async () => {
  const { store, objects, release, image } = fixture();
  const shared = image("shared");
  const orphan = image("orphan");
  release("current", [shared]);
  release("legacy", [shared, orphan], { format: "legacy-manifest" });
  await expect(planCleanup(store, [], now)).rejects.toThrow(
    "releases/legacy/resource-manifest.json",
  );
  const plan = await planCleanup(store, ["legacy"], now);
  expect(plan.orphanImages).toEqual([orphan.key]);
  await applyCleanup(store, plan);
  expect(objects.has("releases/legacy/_upload.json")).toBe(true);
  expect(objects.has("releases/legacy/_complete.json")).toBe(false);
  expect(objects.has(shared.key)).toBe(true);
  expect(objects.has(orphan.key)).toBe(false);
});

test("保留版本图片库存的哈希链失效时拒绝生成清理计划", async () => {
  const { store, json, release } = fixture();
  release("live", []);
  release("retained", []);
  json("releases/retained/image-inventory.json", { images: ["损坏"] });
  await expect(planCleanup(store, [], now)).rejects.toThrow("网站图片库存校验失败");
  await expect(planCleanup(store, ["unlisted"], now)).rejects.toThrow("找不到要清理的资源版本");
});

test("按编码文件摘要保留跨版本共享视频，只清理超龄且键名有效的孤儿 MP4", async () => {
  const { store, objects, json, video, release } = fixture();
  const shared = video("shared");
  const orphan = video("orphan");
  const fresh = video("fresh", recent);
  release("live", [], { videos: [shared] });
  release("selected", [], { videos: [shared, orphan] });
  json("videos/other.mp4", {});
  json(`videos/${orphan.entry.sha256}.webp`, {});

  const plan = await planCleanup(store, ["selected"], now);
  expect(plan.orphanVideos).toEqual([orphan.key]);
  expect(plan.objectCount).toBe(5);
  const removed = [...plan.completionMarkers, ...plan.releaseFiles, orphan.key];
  expect(plan.bytes).toBe(removed.reduce((sum, key) => sum + objects.get(key)!.size, 0));
  await applyCleanup(store, plan);
  expect(objects.has(orphan.key)).toBe(false);
  expect(objects.has(shared.key)).toBe(true);
  expect(objects.has(fresh.key)).toBe(true);
  expect(objects.has("videos/other.mp4")).toBe(true);
  expect(objects.has(`videos/${orphan.entry.sha256}.webp`)).toBe(true);
  expect((await planCleanup(store, ["selected"], now)).objectCount).toBe(0);
});

test.each(["缺失", "损坏"])("保留版本的视频库存文件%s时中止清理", async (failure) => {
  const { store, objects, json, video, release } = fixture();
  const live = video("live");
  release("live", [], { videos: [live] });
  const key = "releases/live/video-inventory.json";
  if (failure === "缺失") objects.delete(key);
  else json(key, []);
  await expect(planCleanup(store, [], now)).rejects.toThrow(/视频库存|video-inventory.json/);
  expect(objects.has(live.key)).toBe(true);
});

test("保留版本的视频库存描述与完成标记不符时拒绝回收", async () => {
  const { store, json, release } = fixture();
  const previous = release("previous", [], { format: "previous-views" });
  expect(ReleaseMarkerSchema.safeParse(previous).success).toBe(false);
  json("releases/previous/_complete.json", { ...previous, storageLayout: SHARED_MEDIA_LAYOUT });
  await expect(planCleanup(store, [], now)).rejects.toThrow("视频库存与存储布局不符");
  json("releases/previous/_complete.json", previous);
  const current = release("current", []);
  json("releases/current/_complete.json", { ...current, storageLayout: "shared-images-v1" });
  await expect(planCleanup(store, [], now)).rejects.toThrow("视频库存与存储布局不符");
});

test("未指定版本时仅清理超龄的未完成上传和孤儿图片", async () => {
  const { store, release, json, image } = fixture();
  const live = image("live");
  const orphan = image("orphan");
  release("live", [live]);
  json("releases/live/_retired.json", { release: "live" });
  json("releases/abandoned/_upload.json", {});
  json("releases/abandoned/resource-manifest.json", {});
  expect(await listReleases(store)).toEqual([
    { releaseId: "abandoned", completedAt: undefined },
    { releaseId: "live", completedAt: old },
  ]);
  expect(await planCleanup(store, [], now)).toMatchObject({
    completionMarkers: [],
    releaseFiles: ["releases/abandoned/resource-manifest.json"],
    orphanImages: [orphan.key],
  });
});

test("删除版本文档中断后可重跑，共享媒体最后删除", async () => {
  const { store, objects, image, video, json, release } = fixture();
  const orphan = image("orphan");
  const clip = video("clip");
  release("live", []);
  release("selected", [orphan], { videos: [clip] });
  json("releases/selected/_upload.json", {}, recent);
  const remove = store.remove.bind(store);
  const removeSpy = vi.spyOn(store, "remove").mockImplementation(async (keys) => {
    if (keys.includes("releases/selected/image-inventory.json")) throw new Error("删除中断");
    await remove(keys);
  });
  const plan = await planCleanup(store, ["selected"], now);
  await expect(applyCleanup(store, plan)).rejects.toThrow("删除中断");
  expect(objects.has("releases/selected/_complete.json")).toBe(false);
  expect(objects.has(orphan.key)).toBe(true);
  expect(objects.has(clip.key)).toBe(true);
  removeSpy.mockRestore();
  await applyCleanup(store, await planCleanup(store, ["selected"], now));
  expect(objects.has("releases/selected/image-inventory.json")).toBe(false);
  expect(objects.has(orphan.key)).toBe(false);
  expect(objects.has(clip.key)).toBe(false);
});

test("清理执行前复核目标桶和计划，计划变化时保留对象", async () => {
  const { store, objects, image, video } = fixture();
  const orphan = image("orphan");
  const report = vi.fn<Parameters<typeof runCleanup>[2]>();
  const options = { bucket: "resources-test", releaseIds: [] };
  await runCleanup(store, options, report);
  const plan = report.mock.calls[0][0];
  expect(plan.orphanImages).toEqual([orphan.key]);
  await expect(
    runCleanup(store, { ...options, bucket: "other", applyPlanId: plan.planId }, report),
  ).rejects.toThrow("清理计划已变化");
  const added = video("added");
  await expect(runCleanup(store, { ...options, applyPlanId: plan.planId }, report)).rejects.toThrow(
    "清理计划已变化",
  );
  expect(objects.has(orphan.key)).toBe(true);
  expect(objects.has(added.key)).toBe(true);
  expect(report).toHaveBeenCalledTimes(1);
  await runCleanup(store, options, report);
  await runCleanup(store, { ...options, applyPlanId: report.mock.calls[1][0].planId }, report);
  expect(objects.size).toBe(0);
});
