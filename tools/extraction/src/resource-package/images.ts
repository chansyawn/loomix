import fs from "node:fs";
import path from "node:path";
import { ImageIndexSchema } from "@loomix/schema/assets";
import type { ImageIndex, WebsiteImageFile } from "@loomix/schema/assets";
import type { PackageInput } from "../extraction/bundle.ts";
import { writeJson } from "../workflow/json.ts";
import { digest } from "../workflow/hashing.ts";
import { within } from "../paths.ts";
import { processImage } from "./image.ts";
import { IMAGE_PROCESSING_REPORT_FILE, WEBSITE_RESOURCE_DIRECTORY } from "./files.ts";

export async function renderImages(
  directory: string,
  extraction: Pick<PackageInput, "directory" | "dataset" | "imageJobs">,
): Promise<ImageIndex> {
  const { dataset } = extraction;
  const website = path.join(directory, WEBSITE_RESOURCE_DIRECTORY);
  fs.mkdirSync(path.join(website, "assets"), { recursive: true });
  const images = [];
  const imageProcessing = [];
  const processed = new Map<string, Omit<WebsiteImageFile, "assetId" | "variant">>();
  for (const job of extraction.imageJobs) {
    const bytes = fs.readFileSync(within(extraction.directory, job.original.file));
    if (digest(bytes) !== job.original.sha256)
      throw new Error(`Original image hash mismatch ${job.assetId}`);
    const key = `${job.original.sha256}:${job.variant}`;
    let result = processed.get(key);
    if (!result) {
      const image = await processImage(bytes, job.variant);
      const sha256 = digest(image.bytes);
      const file = `assets/${sha256}.webp`;
      fs.writeFileSync(path.join(website, file), image.bytes);
      result = {
        file,
        sha256,
        bytes: image.bytes.length,
        width: image.width,
        height: image.height,
      };
      processed.set(key, result);
    }
    images.push({ assetId: job.assetId, variant: job.variant, ...result });
    imageProcessing.push({ ...job, websiteImageFile: result });
  }
  writeJson(path.join(directory, IMAGE_PROCESSING_REPORT_FILE), imageProcessing);
  return ImageIndexSchema.parse({ images, conceptIcons: dataset.conceptIcons });
}
