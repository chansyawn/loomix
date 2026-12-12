import { expect, test } from "vite-plus/test";
import { translationColumns, uniqueTranslation } from "./text.ts";

test("客户端语言列按资源语言绑定", () => {
  expect(translationColumns).toEqual({ "zh-Hant": 2, en: 0, ja: 8 });
});

test("同一字段的多个来源按纯文本归一并去重，缺译保留为空", () => {
  expect(uniqueTranslation([" <b>Blue</b> ", null, "Blue"], "en/color")).toBe("Blue");
  expect(uniqueTranslation(["", "  ", null], "ja/color")).toBeNull();
});

test("同组译文冲突时报告语言、实体、字段和候选文本", () => {
  const address = "ja/hairDyeing.hairstyleConfigs/100/regions.0.name";
  expect(() => uniqueTranslation(["前髪", "後ろ髪"], address)).toThrow(
    `译文冲突：${address} (前髪 / 後ろ髪)`,
  );
});
