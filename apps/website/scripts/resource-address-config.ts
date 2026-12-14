import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { format } from "vite-plus/fmt";
import { parseReleaseBase } from "@loomix/resources/release";
import { HashSchema, SourceSchema } from "@loomix/schema/common";
import {
  OmnidexShardStartsSchema,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  WebsiteResourceFormatVersionSchema,
} from "@loomix/schema/website-resources";
import { z } from "zod";

const resourceBindingSchema = z.strictObject({
  formatVersion: WebsiteResourceFormatVersionSchema,
  locale: z.literal("zh-CN"),
  gameVersion: SourceSchema.shape.gameVersion,
  dataRevision: SourceSchema.shape.dataRevision,
  resourceRevision: SourceSchema.shape.resourceRevision,
  publishedAt: z.iso.datetime().optional(),
  omnidexShardStarts: OmnidexShardStartsSchema,
});
export type ResourceBinding = z.infer<typeof resourceBindingSchema>;
const publishedAddressSchema = resourceBindingSchema.extend({
  resourceBaseUrl: z.string(),
  manifestSha256: HashSchema,
  formatVersion: z.number().int().positive(),
  omnidexShardStarts: z.record(z.string(), z.array(z.number().int().positive())).optional(),
});
export type PublishedAddress = z.infer<typeof publishedAddressSchema>;
export type PublishedResourceBinding = ResourceBinding &
  Pick<PublishedAddress, "resourceBaseUrl" | "manifestSha256">;

export function resourceAddressConfigPath(websiteRoot: string): string {
  return path.join(websiteRoot, "resource-address.json");
}

function parsePublishedAddress(input: unknown) {
  const { resourceBaseUrl, ...binding } = publishedAddressSchema.parse(input);
  return { resourceBaseUrl: parseReleaseBase(resourceBaseUrl).href, ...binding };
}

export function parseResourceAddressConfig(input: unknown): PublishedResourceBinding {
  const { resourceBaseUrl, manifestSha256, ...binding } = parsePublishedAddress(input);
  if (binding.formatVersion !== WEBSITE_RESOURCE_FORMAT_VERSION)
    throw new Error(
      `网站资源绑定为 f${binding.formatVersion}，当前格式为 f${WEBSITE_RESOURCE_FORMAT_VERSION}。请发布当前格式的资源并更新绑定。`,
    );
  return { resourceBaseUrl, manifestSha256, ...resourceBindingSchema.parse(binding) };
}

interface ResourceAddressConfigUpdate extends ReturnType<typeof parsePublishedAddress> {
  commit(binding: PublishedResourceBinding): Promise<void>;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function withResourceAddressConfig<T>(
  root: string,
  action: (address: ResourceAddressConfigUpdate) => Promise<T>,
  warn: (message: string) => void = console.warn,
): Promise<T> {
  const lock = path.join(root, "var/scratch/resources-publish.lock");
  await mkdir(path.dirname(lock), { recursive: true });
  const owner = await open(lock, "wx").catch((cause: unknown) => {
    if (cause instanceof Error && "code" in cause && cause.code === "EEXIST")
      throw new Error(`已有资源发布锁：${lock}；确认原发布进程已结束后，才能删除遗留锁。`, {
        cause,
      });
    throw cause;
  });
  const address = resourceAddressConfigPath(path.join(root, "apps/website"));
  const temporary = path.join(path.dirname(address), `.resource-address-${randomUUID()}.tmp`);
  let committed = false;
  try {
    await owner.writeFile(
      JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }),
    );
    const original = await readFile(address);
    // 发布读取原地址用于核对清单摘要，可在格式升级时原子替换绑定。
    const config = parsePublishedAddress(JSON.parse(original.toString("utf8")));
    async function assertUnchanged() {
      if (!(await readFile(address)).equals(original))
        throw new Error("发布期间网站资源地址配置已变化，请先检查当前改动。");
    }
    const result = await action({
      ...config,
      async commit(binding) {
        if (committed) throw new Error("网站资源地址配置已经提交");
        const config = parseResourceAddressConfig(binding);
        const { code, errors } = await format(address, JSON.stringify(config));
        if (errors.length) throw new Error(`网站资源地址配置格式化失败：${errors[0]!.message}`);
        const file = await open(temporary, "wx");
        try {
          await file.writeFile(code);
        } finally {
          await file.close();
        }
        // 此检查检测已发生的编辑；锁仅约束发布命令，不能锁住外部编辑器。
        await assertUnchanged();
        await rename(temporary, address);
        committed = true;
      },
    });
    if (!committed) await assertUnchanged();
    return result;
  } finally {
    // rename 是提交点；清理失败不能把已经提交的配置误报为未更新。
    for (const clean of [
      () => owner.close(),
      () => rm(temporary, { force: true }),
      () => rm(lock),
    ]) {
      try {
        await clean();
      } catch (error) {
        warn(
          `发布清理失败（网站资源地址配置${committed ? "已更新" : "未更新"}）：${message(error)}`,
        );
      }
    }
  }
}
