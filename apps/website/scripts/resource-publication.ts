import path from "node:path";
import type { MultilingualResources } from "@loomix/resources/website-resources";
import { assertPlayableVideos } from "@loomix/schema/website-resources";
import { installedResources, validateWebsiteResources } from "@loomix/resources/website-resources";
import {
  describePublication,
  PublicationError,
  publishRelease,
  verifyPublishedManifest,
  verifyPublishedRelease,
  type ReportProgress,
} from "@loomix/resources/release";
import { releaseChecks, runReleaseChecks } from "./release-checks/index.ts";
import {
  bindingFromManifest,
  defaultLocalResourcesPath,
  verifyResourceVersion,
} from "./resource-config.ts";
import { withResourceAddressConfig } from "./resource-address-config.ts";

export interface PublicationDependencies {
  publish: typeof publishRelease;
  check: (resources: MultilingualResources) => Promise<void>;
  request: typeof fetch;
  now: () => Date;
  onProgress?: ReportProgress;
  jobs?: number;
  warn?: (message: string) => void;
}

const defaults: PublicationDependencies = {
  publish: publishRelease,
  check: (resources) => runReleaseChecks(resources, releaseChecks, console.error),
  request: (...args) => fetch(...args),
  now: () => new Date(),
};

function resourceUrl(release: string): string {
  return `https://assets.loomix.fun/releases/${release}/`;
}

export async function publishWebsiteResources(
  root: string,
  dryRun = false,
  dependencies: PublicationDependencies = defaults,
) {
  const prepare = async () => {
    // 发布只读取当前工作区安装的网站资源，不受网站环境覆盖值影响。
    const content = await validateWebsiteResources(
      installedResources(path.join(root, defaultLocalResourcesPath)).directory,
    );
    assertPlayableVideos(content.manifest.videos, content.dataset.lifeGuide);
    await dependencies.check(content);
    return content;
  };
  if (dryRun) {
    const content = await prepare();
    return {
      ...describePublication(content, dependencies.now()),
      resourceAddressUpdated: false,
    } as const;
  }
  return withResourceAddressConfig(
    root,
    async (address) => {
      dependencies.onProgress?.({ phase: "prepare" });
      const content = await prepare();
      if (address.manifestSha256 === content.manifestSha256) {
        const { marker, manifest, publishedAt } = await verifyPublishedManifest(
          address.resourceBaseUrl,
          dependencies.request,
          undefined,
          address.manifestSha256,
          dependencies.onProgress,
        );
        verifyResourceVersion(address, manifest, publishedAt);
        const restoreTime = !address.publishedAt && publishedAt !== undefined;
        if (restoreTime)
          await address.commit({
            resourceBaseUrl: address.resourceBaseUrl,
            manifestSha256: marker.manifestSha256,
            ...bindingFromManifest(manifest, publishedAt),
          });
        return {
          releaseId: marker.release,
          manifestSha256: marker.manifestSha256,
          resourceBaseUrl: address.resourceBaseUrl,
          skipped: true,
          dryRun: false,
          resourceAddressUpdated: restoreTime,
        } as const;
      }
      const marker = await dependencies
        .publish(content, {
          onProgress: dependencies.onProgress,
          now: dependencies.now(),
          jobs: dependencies.jobs,
        })
        .catch((cause: unknown) => {
          if (cause instanceof PublicationError)
            throw new Error(
              `${cause.message}\n资源地址：${resourceUrl(cause.release)}\n网站资源地址配置未更新。`,
              { cause },
            );
          throw cause;
        });
      const resourceBaseUrl = resourceUrl(marker.release);
      try {
        const { manifest, publishedAt } = await verifyPublishedRelease(
          resourceBaseUrl,
          dependencies.request,
          undefined,
          content.manifestSha256,
          dependencies.onProgress,
        );
        dependencies.onProgress?.({ phase: "binding" });
        await address.commit({
          resourceBaseUrl,
          manifestSha256: content.manifestSha256,
          ...bindingFromManifest(manifest, publishedAt),
        });
      } catch (cause) {
        throw new Error(
          `资源已上传，网站资源地址配置未更新：${resourceBaseUrl}\nmanifestSha256=${content.manifestSha256}\n${cause instanceof Error ? cause.message : String(cause)}\n修复后可校验此已有版本，再通过 PR 更新网站资源地址配置：\nvp run resources verify --url ${resourceBaseUrl}`,
          { cause },
        );
      }
      const { release: releaseId, ...details } = marker;
      return {
        releaseId,
        ...details,
        resourceBaseUrl,
        skipped: false,
        dryRun: false,
        resourceAddressUpdated: true,
      } as const;
    },
    dependencies.warn,
  );
}

export function publicationDependencies(
  onProgress: ReportProgress,
  jobs: number,
): PublicationDependencies {
  return { ...defaults, onProgress, jobs };
}
