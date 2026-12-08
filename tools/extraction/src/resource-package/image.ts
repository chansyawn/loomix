import type { ImageRef } from "@loomix/schema/assets";
import sharp from "sharp";

export async function processImage(bytes: Buffer, variant: ImageRef["variant"]) {
  const dimensions =
    variant === "banner"
      ? { width: 1024, height: 512 }
      : variant === "icon"
        ? { width: 256, height: 256 }
        : undefined;
  const image = sharp(bytes, { failOn: "warning" });
  if (variant === "illustration") {
    image.resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
      kernel: "lanczos3",
    });
  } else if (dimensions) {
    image.resize({
      ...dimensions,
      fit: variant === "banner" ? "cover" : "contain",
      position: "centre",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
      kernel: "lanczos3",
    });
  }
  const { data, info } = await image
    .webp({ quality: 85, alphaQuality: 100, effort: 4 })
    .toBuffer({ resolveWithObject: true });
  const { format, width, height } = info;
  if (format !== "webp" || !width || !height) throw new Error("Expected WebP image");
  if (dimensions && (width !== dimensions.width || height !== dimensions.height))
    throw new Error("Unexpected processed image dimensions");
  return { bytes: data, width, height };
}
