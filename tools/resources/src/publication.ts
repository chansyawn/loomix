import { assertPlayableVideos } from "@loomix/schema/website-resources";
import { createReleaseId } from "./release-id.ts";
import { configuredStore } from "./configuration.ts";
import type { ReportProgress } from "./transfer.ts";
import type { ValidatedWebsiteResources } from "./validate.ts";

export class PublicationError extends Error {
  readonly release: string;
  readonly phase: "reservation" | "upload";

  constructor(release: string, phase: "reservation" | "upload", cause: unknown) {
    super(
      `资源发布失败：${release}（${phase}）：${cause instanceof Error ? cause.message : String(cause)}`,
      { cause },
    );
    this.name = "PublicationError";
    this.release = release;
    this.phase = phase;
  }
}

export function describePublication(content: ValidatedWebsiteResources, now?: Date) {
  assertPlayableVideos(content.manifest.videos, content.dataset.lifeGuide);
  return {
    releaseId: createReleaseId(content.manifest, 1, now),
    manifestSha256: content.manifestSha256,
    imageFileCount: content.imageFiles.length,
    videoFileCount: content.videoFiles.length,
    documentCount: content.documents.length,
    dryRun: true,
    reserved: false,
  } as const;
}

export async function publishRelease(
  content: ValidatedWebsiteResources,
  options: { bucket?: string; now?: Date; onProgress?: ReportProgress; jobs?: number } = {},
) {
  assertPlayableVideos(content.manifest.videos, content.dataset.lifeGuide);
  const store = await configuredStore(options.bucket, options.onProgress);
  const { publishValidatedContent } = await import("./publish.ts");
  return publishValidatedContent(content, store, options.onProgress, options.now, options.jobs);
}

export async function withUploadProgress<Result>(
  publish: (onProgress: ReportProgress) => Promise<Result>,
  task = "资源发布",
): Promise<Result> {
  const { createUploadProgress } = await import("./progress.ts");
  const progress = createUploadProgress(process.stderr, task);
  try {
    const result = await publish(progress.update);
    progress.finish();
    return result;
  } catch (error) {
    progress.fail();
    throw error;
  }
}
