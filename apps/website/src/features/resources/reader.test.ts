import { afterEach, expect, test, vi } from "vite-plus/test";
import { resourceUrl } from "./reader";

const hash = "a".repeat(64);
const video = `assets/${hash}.mp4`;
const image = `assets/${hash}.webp`;

afterEach(() => vi.unstubAllEnvs());

test.each(["/resources/", `/resources/releases/${hash}/`])(
  "本地资源和开发代理保留包内路径 %s",
  (base) => {
    vi.stubEnv("VITE_RESOURCE_BASE_URL", base);
    for (const path of [video, image, "video-inventory.json", "zh-CN/life-guide/index.json"])
      expect(resourceUrl(path)).toBe(base + path);
    expect(() => resourceUrl("assets/../active.json")).toThrow();
  },
);

test("远程图片和视频使用资源域名根目录，清单跟随发布版本", () => {
  const origin = "https://assets.loomix.fun";
  const base = `${origin}/releases/current/`;
  vi.stubEnv("VITE_RESOURCE_BASE_URL", base);
  expect(resourceUrl(video)).toBe(`${origin}/videos/${hash}.mp4`);
  expect(resourceUrl(image)).toBe(`${origin}/images/${hash}.webp`);
  expect(resourceUrl("video-inventory.json")).toBe(`${base}video-inventory.json`);
  expect(() => resourceUrl("assets/invalid.mp4")).toThrow();
});
