import { expect, test } from "vite-plus/test";
import { commonHintId, companionCardHints } from "@/features/neighbors/reward-data";
import { exclusiveHintLabels } from "./entry-detail/reward-model";
import { hintLabels } from "./acquisition-hints";

test("同一条目保留不同提示身份，输出可见文本时才合并同文并忽略缺名", () => {
  const label = "Ricerca sulla spiaggia";
  const hints = [
    { sourceId: 105, label },
    { sourceId: 100, label: null },
    { sourceId: 113, label },
  ];
  expect(hintLabels(hints)).toEqual([label]);
  expect(hintLabels(null)).toEqual([]);
  expect(hintLabels(undefined)).toEqual([]);
  expect(hints.map((h) => h.sourceId)).toEqual([105, 100, 113]);
});

test("专属奖励只为关联的事件和亲密度事项补充条件", () => {
  const event = "完成友邻事件";
  const hints = [
    { sourceId: 153, label: event },
    { sourceId: 178, label: event },
  ];
  expect(exclusiveHintLabels(hints, { kind: "furniture" }, "云果")).toEqual([
    event,
    "云果 · 完成友邻事件",
  ]);
  const label = "Hadiah Level Persahabatan Tetangga";
  const bond = [
    { sourceId: 128, label },
    { sourceId: 181, label },
  ];
  expect(exclusiveHintLabels(bond, { kind: "clothing", minBondLevel: 7 }, "云果")).toEqual([
    label,
    "云果 · 完成亲密度 7 级事项",
  ]);
  expect(exclusiveHintLabels(bond, { kind: "furniture" }, "云果")).toEqual([label]);
});

test("友邻套组按多数来源 ID 归纳提示，不能合并同文、单项或并列来源", () => {
  const a = { sourceId: 153, label: "完成友邻事件" };
  const b = { sourceId: 178, label: "完成友邻事件" };
  expect(commonHintId([{ hints: [a] }, { hints: [b] }, { hints: null }])).toBeUndefined();
  expect(commonHintId([{ hints: [a] }, { hints: [a, b] }, { hints: null }])).toBe(153);
  expect(commonHintId([{ hints: [a, b] }, { hints: [a, b] }])).toBeUndefined();
  expect(commonHintId([{ hints: [a] }])).toBeUndefined();
});

test("仅归纳创想卡奖组中已确认的共同提示，保留同文的装修备忘和奖组外原文", () => {
  const event = { sourceId: 211, label: "获取提示" };
  const memo = { sourceId: 221, label: "获取提示" };
  const cards = [
    { inEventPool: true, hints: [event] },
    { inEventPool: true, hints: [event] },
    { inEventPool: true, hints: [event] },
    { inEventPool: true, hints: [memo] },
    { inEventPool: true, hints: null },
    { inEventPool: false, hints: [event] },
    { inEventPool: false, hints: [memo] },
  ];
  expect(cards.map(companionCardHints(cards, event.sourceId))).toEqual([
    [],
    [],
    [],
    [memo],
    [],
    [event],
    [memo],
  ]);
  const unconfirmed = cards.map((card) => card.hints ?? []);
  expect(cards.map(companionCardHints(cards, undefined))).toEqual(unconfirmed);
  expect(cards.map(companionCardHints(cards, memo.sourceId))).toEqual(unconfirmed);
  const mostlyMemos = [cards[3]!, cards[3]!, cards[0]!];
  expect(mostlyMemos.map(companionCardHints(mostlyMemos, event.sourceId))).toEqual([
    [memo],
    [memo],
    [event],
  ]);
});
