import fs from "node:fs";
import path from "node:path";
import { ImageIndexSchema, conceptImages } from "@loomix/schema/assets";
import type { ImageRef, WebsiteImageFile } from "@loomix/schema/assets";
import { WEBSITE_IMAGE_INDEX_FILE } from "@loomix/schema/website-resources";
import type { VerifiedExtraction } from "../extraction/bundle.ts";
import { writeJson } from "../workflow/json.ts";
import { digest } from "../workflow/hashing.ts";
import { forEachConcurrent } from "../workflow/concurrency.ts";
import { within } from "../paths.ts";
import { processImage } from "./image.ts";
import { conceptIconIndex } from "../extraction/client-icons/concepts.ts";
import { IMAGE_PROCESSING_REPORT_FILE, WEBSITE_RESOURCE_DIRECTORY } from "./files.ts";

const imageProcessingJobs = 4;
type RenderedImage = Omit<WebsiteImageFile, "assetId" | "variant">;

export async function renderImage(
  website: string,
  bytes: Buffer,
  variant: ImageRef["variant"],
): Promise<RenderedImage> {
  const image = await processImage(bytes, variant);
  const sha256 = digest(image.bytes);
  const file = `assets/${sha256}.webp`;
  fs.writeFileSync(path.join(website, file), image.bytes);
  return { file, sha256, bytes: image.bytes.length, width: image.width, height: image.height };
}

export async function renderImages(
  directory: string,
  extraction: Pick<
    VerifiedExtraction,
    "directory" | "dataset" | "imageJobs" | "clientIcons" | "originals"
  >,
  posters: readonly WebsiteImageFile[] = [],
): Promise<void> {
  const { dataset } = extraction;
  const jobs = [...extraction.imageJobs];
  const conceptIcons = dataset.conceptIcons ?? conceptIconIndex(extraction.clientIcons);
  const originals = new Map(extraction.originals.map((original) => [original.object, original]));
  const assignedConcepts = new Set(
    jobs.filter((job) => job.variant === "concept-icon").map((job) => job.assetId),
  );
  for (const assetId of new Set(conceptImages(conceptIcons).map((image) => image.assetId))) {
    if (assignedConcepts.has(assetId)) continue;
    const original = originals.get(assetId);
    if (!original) throw new Error(`Missing concept icon original ${assetId}`);
    jobs.push({ assetId, variant: "concept-icon", original });
  }
  const website = path.join(directory, WEBSITE_RESOURCE_DIRECTORY);
  fs.mkdirSync(path.join(website, "assets"), { recursive: true });
  const images: WebsiteImageFile[] = [];
  const imageProcessing: ((typeof jobs)[number] & { websiteImageFile: RenderedImage })[] = [];
  const processed = new Map<string, ReturnType<typeof renderImage>>();
  await forEachConcurrent(jobs.entries(), imageProcessingJobs, async ([index, job]) => {
    const bytes = fs.readFileSync(within(extraction.directory, job.original.file));
    if (digest(bytes) !== job.original.sha256)
      throw new Error(`Original image hash mismatch ${job.assetId}`);
    const key = `${job.original.sha256}:${job.variant}`;
    let rendering = processed.get(key);
    if (!rendering) {
      rendering = renderImage(website, bytes, job.variant);
      processed.set(key, rendering);
    }
    const result = await rendering;
    images[index] = { assetId: job.assetId, variant: job.variant, ...result };
    imageProcessing[index] = { ...job, websiteImageFile: result };
  });
  const imageIndex = ImageIndexSchema.parse({ images: [...images, ...posters], conceptIcons });
  writeJson(path.join(website, WEBSITE_IMAGE_INDEX_FILE), imageIndex);
  writeJson(path.join(directory, IMAGE_PROCESSING_REPORT_FILE), imageProcessing);
}
