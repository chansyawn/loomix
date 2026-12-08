import type { ImageRef } from "@loomix/schema/assets";
import sharp from "sharp";

export function imageDimensions(variant: ImageRef["variant"]) {
  return variant === "banner" ? { width: 1024, height: 512 } : { width: 256, height: 256 };
}

async function webpDimensions(bytes: Buffer) {
  const { format, width, height } = await sharp(bytes, { failOn: "warning" }).metadata();
  if (format !== "webp" || !width || !height) throw new Error("Expected WebP image");
  return { width, height };
}

export async function processImage(bytes: Buffer, variant: ImageRef["variant"]) {
  if (variant === "illustration") return processNeighborImage(bytes);
  if (variant === "card-background" || variant === "concept-icon") {
    const output = await sharp(bytes, { failOn: "warning" })
      .webp({ quality: 85, alphaQuality: 100, effort: 4 })
      .toBuffer();
    const { width, height } = await webpDimensions(output);
    return { bytes: output, width, height };
  }
  const dimensions = imageDimensions(variant);
  const output = await sharp(bytes, { failOn: "warning" })
    .resize({
      ...dimensions,
      fit: variant === "banner" ? "cover" : "contain",
      position: "centre",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
      kernel: "lanczos3",
    })
    .webp({ quality: 85, alphaQuality: 100, effort: 4 })
    .toBuffer();
  const decoded = await webpDimensions(output);
  if (decoded.width !== dimensions.width || decoded.height !== dimensions.height)
    throw new Error("Unexpected processed image dimensions");
  return { bytes: output, ...dimensions };
}

export async function processNeighborImage(bytes: Buffer) {
  const output = await sharp(bytes, { failOn: "warning" })
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
      kernel: "lanczos3",
    })
    .webp({ quality: 85, alphaQuality: 100, effort: 4 })
    .toBuffer();
  const { width, height } = await webpDimensions(output);
  return { bytes: output, width, height };
}
