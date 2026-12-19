import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const directory = new URL("../public/", import.meta.url);
const logo = await readFile(new URL("logo.svg", directory));
const icons = [
  { file: "logo.png", size: 300 },
  { file: "icons/app-192.png", size: 192 },
  { file: "icons/app-512.png", size: 512 },
  { file: "icons/apple-touch-icon.png", size: 180 },
];

for (const { file, size } of icons) {
  const inset = Math.round(size / 10);
  await sharp(logo)
    .resize(size - 2 * inset)
    .extend({ top: inset, bottom: inset, left: inset, right: inset, background: "transparent" })
    .png()
    .toFile(fileURLToPath(new URL(file, directory)));
}
