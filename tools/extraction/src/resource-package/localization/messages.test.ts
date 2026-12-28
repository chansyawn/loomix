import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { hashTextKey } from "../../extraction/source/decode/tables.ts";
import { readJson, writeJson } from "../../workflow/json.ts";
import { projectMessages, syncMessages } from "./messages.ts";

const size = { size: ["Codex_Creature_Size_CM", "[#0]厘", ["value"]] } as const;

test("越南语礼物偏好区分喜爱和好感，客户端修正后提示复核", () => {
  const project = (favor: string) =>
    projectMessages(
      (hash, locale) => {
        if (locale === "vi") return hash === 1 ? "Yêu Thích" : favor;
        return hash === 1 ? "喜爱" : "好感";
      },
      { gift_love: [1, "喜爱"], gift_favor: [2, "好感"] },
    );
  expect(project("Yêu Thích").find(({ locale }) => locale === "vi")?.messages).toEqual({
    gift_love: "Yêu Thích",
    gift_favor: "Thích",
  });
  expect(() => project("Thích")).toThrow("原文已变化");
});

test("土耳其语敲矿目录采用玩法名，客户端调整来源句时重新核对", () => {
  const project = (text: string) =>
    projectMessages((_, locale) => (locale === "tr" ? text : "敲矿"), {
      handbook_mining: [1, "敲矿"],
      mining_source: [1, "敲矿"],
    });
  expect(
    project("Maden yatağından elde edilir").find(({ locale }) => locale === "tr")?.messages,
  ).toEqual({ handbook_mining: "Madencilik", mining_source: "Maden yatağından elde edilir" });
  expect(() => project("Madencilik")).toThrow("原文已变化");
});

test("客户端界面标签的排版换行转为空格，保留单词边界", () => {
  const catalogs = projectMessages(
    (_, locale) => (locale === "zh-Hans" ? "种植能力" : "Năng Lực\\nTrồng Trọt"),
    { farming_skill: [123, "种植能力"] },
  );
  expect(catalogs.find(({ locale }) => locale === "vi")?.messages.farming_skill).toBe(
    "Năng Lực Trồng Trọt",
  );
});

test("按文本键或哈希读多语原文，保留语言自己的空格和参数顺序", () => {
  const units = new Map([
    ["zh-Hans", "[#0]厘"],
    ["zh-Hant", "[#0]公分"],
    ["ja", "[#0]cm"],
    ["fr", "[#0] cm"],
  ]);
  const catalogs = projectMessages(
    (hash, locale) => {
      if (hash === hashTextKey("Codex_Creature_Size_CM")) return units.get(locale) ?? "[#0] cm";
      if (hash === 123)
        return locale === "en" ? "<color=#ffaa00>[#1]</color> / [#0]" : "[#0] / [#1]";
    },
    { ...size, order: [123, "[#0] / [#1]", ["first", "second"]] },
  );
  expect(
    Object.fromEntries(catalogs.map(({ locale, messages }) => [locale, messages.size])),
  ).toMatchObject({
    "zh-Hans": "{value}厘",
    "zh-Hant": "{value}公分",
    en: "{value} cm",
    ja: "{value}cm",
    fr: "{value} cm",
  });
  expect(catalogs.find(({ locale }) => locale === "en")?.messages.order).toBe("{second} / {first}");
});

test.each([null, "", "[empty]", "cm", "[#1]cm", "[#0][#0]", "[#0]{cm}", "<icon>[#0]"])(
  "拒绝缺译、未知标记或参数不一致的文本 %s",
  (invalid) => {
    expect(() =>
      projectMessages((_, locale) => (locale === "en" ? invalid : "[#0]厘"), size),
    ).toThrow("en/size (Codex_Creature_Size_CM)");
  },
);

test("简中原文变更时阻止自动套用旧映射", () => {
  expect(() => projectMessages(() => "[#0]米", size)).toThrow("客户端原文变化");
});

test("校验模式只报告差异，写入前检查所有语言的重名，移除已撤销的映射", ({ onTestFinished }) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-messages-"));
  onTestFinished(() => fs.rmSync(directory, { recursive: true, force: true }));
  const catalogs = projectMessages(() => "[#0]厘", size);
  for (const { locale } of catalogs) writeJson(path.join(directory, `${locale}.json`), {});
  const file = path.join(directory, "client", "zh-Hans.json");
  writeJson(file, { stale: "旧文案" });
  expect(() => syncMessages(catalogs, false, directory)).toThrow("zh-Hans/stale");
  const manual = path.join(directory, "ja.json");
  writeJson(manual, { size: "冲突" });
  expect(() => syncMessages(catalogs, true, directory)).toThrow("ja/size");
  expect(readJson(file)).toEqual({ stale: "旧文案" });
  writeJson(manual, {});
  expect(syncMessages(catalogs, true, directory)).toHaveLength(catalogs.length + 1);
  expect(readJson(file)).toEqual({ size: "{value}厘" });
  expect(syncMessages(catalogs, false, directory)).toEqual([]);
});
