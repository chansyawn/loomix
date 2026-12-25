import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  paginateListObjectsV2,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { SHARED_IMAGE_PREFIX } from "@loomix/schema/assets";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { immutableCacheControl } from "./release.ts";
import { transferPolicy, type ReportProgress } from "./transfer.ts";

export interface ReleaseStore {
  tryReserve(key: string, bytes: Uint8Array, contentType: string, hash: string): Promise<boolean>;
  put(
    key: string,
    bytes: Uint8Array,
    contentType: string,
    hash: string,
    cacheControl?: string,
    encoding?: "gzip",
  ): Promise<void>;
  verify(key: string, size: number, hash: string, encoding?: "gzip"): Promise<void>;
  list(prefix: string): Promise<StoredObject[]>;
}

export interface StoredObject {
  key: string;
  size: number;
  modified: Date;
}

export interface MaintenanceStore extends Pick<ReleaseStore, "list"> {
  read(key: string): Promise<Uint8Array>;
  remove(keys: readonly string[]): Promise<void>;
}

export class ObjectMissingError extends Error {}

function metadataNumber(value: unknown, field: "httpStatusCode" | "attempts"): number | undefined {
  if (typeof value !== "object" || value === null || !("$metadata" in value)) return;
  const metadata = value.$metadata;
  if (typeof metadata !== "object" || metadata === null) return;
  const number: unknown = Reflect.get(metadata, field);
  if (typeof number === "number") return number;
}

export function reportStorageRetries(report: ReportProgress, key: string, outcome: unknown) {
  const attempts = metadataNumber(outcome, "attempts") ?? 1;
  if (attempts > 1)
    report({
      phase: "retry",
      key,
      retries: attempts - 1,
      ...(outcome instanceof Error && { error: String(outcome) }),
    });
}

function isConditionalWriteConflict(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "PreconditionFailed" || error.name === "ConditionalRequestConflict")
    return true;
  return metadataNumber(error, "httpStatusCode") === 412;
}

export function createR2Store(
  accountId: string,
  bucket: string,
  accessKeyId: string,
  secretAccessKey: string,
  report?: ReportProgress,
): ReleaseStore & MaintenanceStore {
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
    maxAttempts: transferPolicy.maxAttempts,
    retryMode: transferPolicy.retryMode,
    requestHandler: {
      httpsAgent: { keepAlive: true, maxSockets: transferPolicy.maxSockets },
      connectionTimeout: transferPolicy.connectionTimeout,
      requestTimeout: transferPolicy.requestTimeout,
      throwOnRequestTimeout: true,
    },
  });
  if (report) {
    // 在 SDK 重试层外读取最终尝试次数，包含失败请求和分页请求。
    client.middlewareStack.add(
      (next) => async (args) => {
        const key =
          "Key" in args.input
            ? args.input.Key
            : "Prefix" in args.input
              ? args.input.Prefix
              : bucket;
        try {
          const result = await next(args);
          reportStorageRetries(report, key ?? bucket, result.output);
          return result;
        } catch (error) {
          reportStorageRetries(report, key ?? bucket, error);
          throw error;
        }
      },
      { step: "initialize", name: "reportStorageAttempts" },
    );
  }
  async function put(
    key: string,
    bytes: Uint8Array,
    contentType: string,
    hash: string,
    cacheControl = immutableCacheControl,
    encoding?: "gzip",
  ): Promise<void> {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: bytes,
        ContentMD5: createHash("md5").update(bytes).digest("base64"),
        ContentType: contentType,
        ContentEncoding: encoding,
        CacheControl: cacheControl,
        Metadata: { sha256: hash },
        IfNoneMatch: "*",
      }),
    );
  }
  return {
    async tryReserve(key, bytes, contentType, hash) {
      try {
        await put(key, bytes, contentType, hash);
        return true;
      } catch (error) {
        if (isConditionalWriteConflict(error)) return false;
        throw error;
      }
    },
    put,
    async verify(key, size, hash, encoding) {
      const result = await client
        .send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
        .catch((error: unknown) => {
          if (metadataNumber(error, "httpStatusCode") === 404)
            throw new ObjectMissingError(`找不到对象：${key}`);
          throw error;
        });
      if (
        result.ContentLength !== size ||
        result.ContentEncoding !== encoding ||
        result.Metadata?.sha256 !== hash ||
        (key.startsWith(SHARED_IMAGE_PREFIX) &&
          (result.ContentType !== "image/webp" || result.CacheControl !== immutableCacheControl)) ||
        (key.startsWith("videos/") &&
          (result.ContentType !== "video/mp4" || result.CacheControl !== immutableCacheControl))
      ) {
        throw new Error(`Remote object verification failed: ${key}`);
      }
    },
    async list(prefix) {
      const objects: StoredObject[] = [];
      for await (const page of paginateListObjectsV2(
        { client },
        { Bucket: bucket, Prefix: prefix },
      ))
        for (const object of page.Contents ?? []) {
          if (
            !object.Key?.startsWith(prefix) ||
            object.Size === undefined ||
            !object.LastModified ||
            !Number.isFinite(object.LastModified.getTime())
          )
            throw new Error(`无效的 R2 对象列表：${prefix}`);
          objects.push({ key: object.Key, size: object.Size, modified: object.LastModified });
        }
      return objects;
    },
    async read(key) {
      const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!result.Body) throw new Error(`对象响应无内容：${key}`);
      const bytes = await result.Body.transformToByteArray();
      return result.ContentEncoding === "gzip" ? gunzipSync(bytes) : bytes;
    },
    async remove(keys) {
      for (let offset = 0; offset < keys.length; offset += 1000) {
        const result = await client.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: {
              Objects: keys.slice(offset, offset + 1000).map((Key) => ({ Key })),
              Quiet: true,
            },
          }),
        );
        if (result.Errors?.length)
          throw new Error(
            `删除对象失败：${result.Errors.map((error) => `${error.Key} (${error.Code})`).join(", ")}`,
          );
      }
    },
  };
}
