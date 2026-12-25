import { SHARED_IMAGE_PREFIX, SharedImageKeySchema, sharedImageKey } from "@loomix/schema/assets";
import { ReleaseIdSchema, ReleaseMarkerSchema, SHARED_MEDIA_LAYOUT } from "@loomix/schema/release";
import { z } from "zod";
import {
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WebsiteFileDigestSchema,
  VideoFileSchema,
  VideoInventorySchema,
  assertPlayableVideos,
} from "@loomix/schema/website-resources";
import { readImageInventory } from "./views.ts";
import { sha256 } from "./files.ts";
import type { MaintenanceStore, StoredObject } from "./store.ts";

const cleanupMinAge = 7 * 86_400_000;
// 旧版完成标记仅供回收识别，保留旧图片库存时无需解析历史页面契约。
const retainedMarker = ReleaseMarkerSchema.extend({
  storageLayout: z.enum(["shared-images-v1", SHARED_MEDIA_LAYOUT]),
});
const retainedImageManifestSchema = z.object({
  views: z.object({ imageInventory: WebsiteFileDigestSchema }),
});

function decode(bytes: Uint8Array): unknown {
  return JSON.parse(Buffer.from(bytes).toString("utf8"));
}

async function retainedMedia(
  store: MaintenanceStore,
  release: string,
  completionKey: string,
): Promise<string[]> {
  const marker = retainedMarker.parse(decode(await store.read(completionKey)));
  if (marker.release !== release) throw new Error(`完成标记与资源版本不符：${release}`);
  const prefix = `releases/${release}/`;
  const manifestBytes = await store.read(`${prefix}${WEBSITE_RESOURCE_MANIFEST_FILE}`);
  if (sha256(manifestBytes) !== marker.manifestSha256)
    throw new Error(`网站资源清单哈希不符：${release}`);
  const manifest = decode(manifestBytes);
  const parsed = retainedImageManifestSchema.safeParse(manifest);
  if (!parsed.success)
    throw new Error(`保留版本的公开资源清单无法校验，无法回收共享图片：${release}`, {
      cause: parsed.error,
    });
  const inventory = readImageInventory(
    parsed.data.views.imageInventory,
    await store.read(`${prefix}${WEBSITE_IMAGE_INVENTORY_FILE}`),
  );
  const keys = [...inventory.keys()].map(sharedImageKey);
  if (marker.storageLayout === SHARED_MEDIA_LAYOUT) {
    const { videos } = z.object({ videos: VideoInventorySchema }).parse(manifest);
    assertPlayableVideos(videos);
    for (const video of videos) keys.push(video.media!.file);
  } else if (manifest && typeof manifest === "object" && "videos" in manifest)
    throw new Error("历史资源标记与视频清单不一致 " + release);
  return keys;
}

async function releasesById(store: MaintenanceStore) {
  const releases = new Map<string, Map<string, StoredObject>>();
  for (const object of await store.list("releases/")) {
    const match = /^releases\/([^/]+)\/(.+)$/.exec(object.key);
    if (!match) throw new Error(`无法识别资源版本对象：${object.key}`);
    const release = ReleaseIdSchema.parse(match[1]);
    const files = releases.get(release) ?? new Map();
    files.set(match[2], object);
    releases.set(release, files);
  }
  return releases;
}

export async function listReleases(store: MaintenanceStore) {
  return Array.from(await releasesById(store), ([releaseId, files]) => ({
    releaseId,
    completedAt: files.get("_complete.json")?.modified,
  })).sort((left, right) => left.releaseId.localeCompare(right.releaseId));
}

export async function planCleanup(
  store: MaintenanceStore,
  releaseIds: readonly string[],
  now = new Date(),
) {
  const selected = new Set(releaseIds.map((release) => ReleaseIdSchema.parse(release)));
  const releases = await releasesById(store);
  for (const release of selected)
    if (!releases.has(release)) throw new Error(`找不到要清理的资源版本：${release}`);

  const oldEnough = (object: StoredObject) =>
    now.getTime() - object.modified.getTime() >= cleanupMinAge;

  const marked = new Set<string>();
  const releasesToRemove: string[] = [];
  const completionMarkers: StoredObject[] = [];
  const releaseFiles: StoredObject[] = [];
  for (const [release, files] of releases) {
    const complete = files.get("_complete.json");
    const selectedForRemoval = selected.has(release);
    if (complete && !selectedForRemoval) {
      for (const key of await retainedMedia(store, release, complete.key)) marked.add(key);
      continue;
    }
    const upload = files.get("_upload.json");
    const content = [...files.entries()]
      .filter(([name]) => name !== "_upload.json" && name !== "_complete.json")
      .map(([, object]) => object);
    if (!selectedForRemoval && !upload && content.length)
      throw new Error(`资源版本缺少占号或完成标记：${release}`);
    const abandoned = upload && oldEnough(upload) && content.every(oldEnough);
    if (!selectedForRemoval && !abandoned) continue;
    if (complete || content.length) releasesToRemove.push(release);
    if (complete) completionMarkers.push(complete);
    releaseFiles.push(...content);
  }

  const orphanImages = (await store.list(SHARED_IMAGE_PREFIX)).filter(
    (object) =>
      SharedImageKeySchema.safeParse(object.key).success &&
      !marked.has(object.key) &&
      oldEnough(object),
  );
  const orphanVideos = (await store.list("videos/")).filter(
    (object) =>
      VideoFileSchema.safeParse(object.key).success && !marked.has(object.key) && oldEnough(object),
  );
  const objects = [...completionMarkers, ...releaseFiles, ...orphanImages, ...orphanVideos];
  const keys = (files: StoredObject[]) => files.map((file) => file.key).sort();
  return {
    selectedReleases: [...selected].sort(),
    releasesToRemove: releasesToRemove.sort(),
    completionMarkers: keys(completionMarkers),
    releaseFiles: keys(releaseFiles),
    orphanImages: keys(orphanImages),
    orphanVideos: keys(orphanVideos),
    objectCount: objects.length,
    bytes: objects.reduce((sum, object) => sum + object.size, 0),
  };
}

export async function applyCleanup(
  store: MaintenanceStore,
  plan: Awaited<ReturnType<typeof planCleanup>>,
): Promise<void> {
  await store.remove(plan.completionMarkers);
  await store.remove(plan.releaseFiles);
  await store.remove(plan.orphanImages);
  await store.remove(plan.orphanVideos);
}

export interface CleanupOptions {
  bucket: string;
  releaseIds: readonly string[];
  applyPlanId?: string;
}

export type CleanupReport = Awaited<ReturnType<typeof planCleanup>> & { planId: string };

export async function runCleanup(
  store: MaintenanceStore,
  options: CleanupOptions,
  report: (plan: CleanupReport) => void,
): Promise<void> {
  const plan = await planCleanup(store, options.releaseIds);
  const planId = sha256(Buffer.from(JSON.stringify({ bucket: options.bucket, ...plan })));
  if (options.applyPlanId !== undefined && options.applyPlanId !== planId)
    throw new Error("清理计划已变化，请重新预演");
  report({ planId, ...plan });
  if (options.applyPlanId !== undefined) await applyCleanup(store, plan);
}
