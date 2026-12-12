import { expect, test } from "vite-plus/test";
import { translationColumns, uniqueTranslation } from "./text.ts";

test("客户端语言列按资源语言绑定", () => {
  expect(Object.entries(translationColumns).sort((left, right) => left[1] - right[1])).toEqual([
    ["en", 0],
    ["zh-Hant", 2],
    ["fr", 3],
    ["de", 4],
    ["es", 5],
    ["pt", 6],
    ["ru", 7],
    ["ja", 8],
    ["ko", 9],
    ["th", 10],
    ["vi", 11],
    ["id", 12],
    ["tr", 13],
    ["it", 14],
  ]);
});

test("同一字段的多个来源按纯文本归一并去重，缺译保留为空", () => {
  expect(uniqueTranslation([" <b>Blue</b> ", null, "Blue"], "en/color")).toBe("Blue");
  expect(uniqueTranslation(["", "  ", null], "ja/color")).toBeNull();
});

test("备忘标题原样保留尖括号和书名号", () => {
  for (const title of ["<약속>", "《约定》", "『約束』", "Promise"])
    expect(uniqueTranslation([null, title, title], "memoTitle", "raw")).toBe(title);
});

test("同组译文冲突时报告语言、实体、字段和候选文本", () => {
  const address = "ja/hairDyeing.hairstyleConfigs/100/regions.0.name";
  expect(() => uniqueTranslation(["前髪", "後ろ髪"], address)).toThrow(
    `译文冲突：${address} (前髪 / 後ろ髪)`,
  );
});
