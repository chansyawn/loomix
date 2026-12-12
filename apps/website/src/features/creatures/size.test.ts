import { expect, test } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { creatureSizeLabel } from "./size";

test.each([
  ["zh-Hans", "36–72厘"],
  ["zh-Hant", "36–72公分"],
  ["en", "36–72 cm"],
  ["ja", "36–72cm"],
  ["es", "36–72 li"],
  ["fr", "36–72 cm"],
  ["ko", "36–72cm"],
  ["ru", "36–72 см"],
  ["th", "36–72 ซม."],
] as const)("生物尺寸按 %s 的客户端模板显示，不换算数值", (locale, expected) => {
  const original = getLocale;
  try {
    overwriteGetLocale(() => locale);
    expect(creatureSizeLabel({ min: 36, max: 72 })).toBe(expected);
    expect(creatureSizeLabel(null)).toBeNull();
  } finally {
    overwriteGetLocale(original);
  }
});
