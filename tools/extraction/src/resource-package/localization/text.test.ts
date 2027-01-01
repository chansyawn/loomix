import { expect, test } from "vite-plus/test";
import { createFixture } from "../../extraction/source/neighbors/fixtures/tables.ts";
import { fieldSource } from "../../extraction/evidence/table.ts";
import { translationColumns } from "../../extraction/source/decode/textmap.ts";
import { acquisitionHintTranslation, clientTranslation, uniqueTranslation } from "./text.ts";

test("内联描述须匹配生物原文，出现独立文本来源后拒绝旧名单", ({ onTestFinished }) => {
  const fixture = createFixture({
    189: [[42, null, null, null, null, null, "生物介绍"]],
    96: [[42, null, null, null, { text: "生物介绍" }]],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const items = [{ id: 42, description: "生物介绍" }];
  const expected = new Set([42]);
  const inline = clientTranslation(tables, []).inlineCreatureDescriptions;
  expect(inline(items, expected)).toEqual(expected);
  expect(() => inline([{ id: 42, description: "其他说明" }], expected)).toThrow("内联原文");
  expect(() => inline(items, new Set())).toThrow("请复核");
  const linked = clientTranslation(tables, [
    {
      entity: { collection: "catalog.items", id: 42 },
      fieldPath: "description",
      status: "confirmed",
      reasonCode: null,
      ruleId: "client.catalog.description",
      sources: [fieldSource(tables.rows(96)[0]!, [4])],
    },
  ]).inlineCreatureDescriptions;
  expect(() => linked(items, expected)).toThrow("请复核");
  expect(linked(items, new Set()).size).toBe(0);
});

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

test("获取提示按来源 ID 取词，简中同名不串译、目标语言同名不合并", ({ onTestFinished }) => {
  const fixture = createFixture({
    631: [[153, { text: "完成友邻事件" }], [178, { text: "完成友邻事件" }], [100]],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const hints = [
    { sourceId: 178, label: "完成友邻事件" },
    { sourceId: 153, label: "完成友邻事件" },
    { sourceId: 100, label: null },
  ];
  const translate = acquisitionHintTranslation(tables, (entry, locale) => {
    if (!entry || locale === "de") return null;
    return locale === "it" ? "Evento" : `Event ${entry.index}`;
  });
  const address = "catalog.items/1";
  expect(translate(hints, "en", address)).toEqual([
    { sourceId: 178, label: "Event 1001" },
    { sourceId: 153, label: "Event 1000" },
    { sourceId: 100, label: null },
  ]);
  expect(translate(hints, "it", address)).toEqual([
    { sourceId: 178, label: "Evento" },
    { sourceId: 153, label: "Evento" },
    { sourceId: 100, label: null },
  ]);
  expect(translate(null, "en", address)).toBeNull();
  expect(() => translate(hints, "de", address)).toThrow("de/catalog.items/1/acquisitionHints/178");
  expect(() => translate([{ sourceId: 999, label: null }], "en", address)).toThrow("未知获取提示");
  expect(() => translate([{ sourceId: 153, label: "名称变化" }], "en", address)).toThrow(
    "获取提示原文不符",
  );
});
