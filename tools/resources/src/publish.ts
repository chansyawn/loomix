import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { forEachConcurrent } from "./concurrency.ts";
import {
  batchProgress,
  documentJobs,
  transferFiles,
  transferPolicy,
  type ReportProgress,
} from "./transfer.ts";
import { SHARED_MEDIA_LAYOUT, type ReleaseMarker } from "@loomix/schema/release";
import { readRegularFile, sha256 } from "./files.ts";
import type { DocumentFile } from "./load.ts";
import type { LocalAssetFile, ValidatedWebsiteResources } from "./validate.ts";
import { createReleaseId } from "./release-id.ts";
import { PublicationError } from "./publication.ts";
import { ObjectMissingError, type ReleaseStore } from "./store.ts";
import { sharedMedia } from "./release.ts";

const compress = promisify(gzip);

async function compressDocuments(files: readonly DocumentFile[], jobs: number) {
  const documents = [...files];
  await forEachConcurrent([...files.keys()], jobs, async (index) => {
    const file = files[index]!;
    const bytes = await compress(file.bytes);
    documents[index] = { key: file.key, bytes, sha256: sha256(bytes) };
  });
  return documents;
}

async function reserveRelease(
  content: ValidatedWebsiteResources,
  store: ReleaseStore,
  date: Date,
): Promise<ReleaseMarker> {
  for (let sequence = 1; sequence <= 999; sequence++) {
    const release = createReleaseId(content.manifest, sequence, date);
    const marker = {
      release,
      manifestSha256: content.manifestSha256,
      storageLayout: SHARED_MEDIA_LAYOUT,
    } satisfies ReleaseMarker;
    const bytes = Buffer.from(JSON.stringify(marker));
    try {
      if (
        await store.tryReserve(
          `releases/${release}/_upload.json`,
          bytes,
          "application/json",
          sha256(bytes),
        )
      )
        return marker;
    } catch (cause) {
      throw new PublicationError(release, "reservation", cause);
    }
  }
  throw new Error(
    `当日当前版本的发布序号已用尽：${createReleaseId(content.manifest, 999, date)}；请等待下一个 UTC 日期，不要覆盖或回收占号。`,
  );
}

export async function publishValidatedContent(
  content: ValidatedWebsiteResources,
  store: ReleaseStore,
  onProgress?: ReportProgress,
  date = new Date(),
  jobs?: number,
) {
  const concurrency = documentJobs(jobs);
  onProgress?.({ phase: "reservation" });
  const marker = await reserveRelease(content, store, date);
  try {
    return { ...marker, ...(await uploadContent(content, marker, store, concurrency, onProgress)) };
  } catch (cause) {
    throw new PublicationError(marker.release, "upload", cause);
  }
}

async function ensureAsset(
  file: LocalAssetFile,
  phase: keyof typeof sharedMedia,
  store: ReleaseStore,
): Promise<boolean> {
  const media = sharedMedia[phase];
  const key = media.key(file.sha256);
  try {
    await store.verify(key, file.size, file.sha256);
    return false;
  } catch (error) {
    if (!(error instanceof ObjectMissingError)) throw error;
  }
  const bytes = await readRegularFile(file.path);
  if (bytes.length !== file.size || sha256(bytes) !== file.sha256)
    throw new Error(`发布期间媒体文件发生变化：${file.key}`);
  const created = await store.tryReserve(key, bytes, media.contentType, file.sha256);
  await store.verify(key, file.size, file.sha256);
  return created;
}

async function uploadAssets(
  phase: keyof typeof sharedMedia,
  files: readonly LocalAssetFile[],
  store: ReleaseStore,
  onProgress?: ReportProgress,
) {
  let uploaded = 0;
  await transferFiles(
    phase,
    files,
    transferPolicy[phase],
    (file) => file.size,
    (file) => sharedMedia[phase].key(file.sha256),
    async (file) => {
      if (await ensureAsset(file, phase, store)) uploaded++;
    },
    onProgress,
  );
  return { uploaded, reused: files.length - uploaded };
}

async function writeDocument(store: ReleaseStore, key: string, document: DocumentFile) {
  try {
    await store.put(
      key,
      document.bytes,
      "application/json; charset=utf-8",
      document.sha256,
      undefined,
      "gzip",
    );
  } catch (cause) {
    // 响应丢失时写入可能已落盘，以远端对象的大小和摘要复核。
    try {
      await store.verify(key, document.bytes.length, document.sha256, "gzip");
    } catch (verificationError) {
      throw new AggregateError(
        [cause, verificationError],
        `资料上传失败且无法复核：${key}（${String(cause)}，${String(verificationError)}）`,
      );
    }
  }
}

async function verifyReleaseInventory(
  store: ReleaseStore,
  prefix: string,
  documents: readonly DocumentFile[],
  markerSize: number,
  report?: ReportProgress,
) {
  const expected = new Map(documents.map(({ key, bytes }) => [`${prefix}${key}`, bytes.length]));
  const markerKey = `${prefix}_upload.json`;
  expected.set(markerKey, markerSize);
  const advance = batchProgress(
    "inventory",
    documents.length,
    documents.reduce((sum, file) => sum + file.bytes.length, 0),
    report,
  );
  for (const { key, size } of await store.list(prefix)) {
    const expectedSize = expected.get(key);
    if (expectedSize === undefined) throw new Error(`版本前缀包含非预期对象：${key}`);
    if (size !== expectedSize) throw new Error(`版本对象大小不符：${key}`);
    expected.delete(key);
    if (key !== markerKey) advance(size);
  }
  if (expected.size > 0)
    throw new Error(`版本对象缺失：${[...expected.keys()].slice(0, 5).join("、")}`);
}

async function uploadContent(
  content: ValidatedWebsiteResources,
  marker: ReleaseMarker,
  store: ReleaseStore,
  jobs: number,
  onProgress?: ReportProgress,
) {
  const prefix = `releases/${marker.release}/`;
  const images = await uploadAssets("images", content.imageFiles, store, onProgress);
  const videos = await uploadAssets("videos", content.videoFiles, store, onProgress);
  const documents = await compressDocuments(content.documents, jobs);
  await transferFiles(
    "documents",
    documents,
    jobs,
    (document) => document.bytes.length,
    (document) => document.key,
    (document) => writeDocument(store, `${prefix}${document.key}`, document),
    onProgress,
  );
  const bytes = Buffer.from(JSON.stringify(marker));
  await verifyReleaseInventory(store, prefix, documents, bytes.length, onProgress);
  onProgress?.({ phase: "marker" });
  await store.put(`${prefix}_complete.json`, bytes, "application/json", sha256(bytes), "no-store");
  await store.verify(`${prefix}_complete.json`, bytes.length, sha256(bytes));
  return {
    uploadedImageCount: images.uploaded,
    reusedImageCount: images.reused,
    uploadedVideoCount: videos.uploaded,
    reusedVideoCount: videos.reused,
  };
}
