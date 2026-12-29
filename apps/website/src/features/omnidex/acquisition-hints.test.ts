import { expect, test } from "vite-plus/test";
import { commonHintId } from "@/features/neighbors/reward-data";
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
  expect(exclusiveHintLabels(hints, "furniture", "云果")).toEqual([event, "云果 · 完成友邻事件"]);
  const label = "Hadiah Level Persahabatan Tetangga";
  const bond = [
    { sourceId: 128, label },
    { sourceId: 181, label },
  ];
  expect(exclusiveHintLabels(bond, "clothing", "云果")).toEqual([
    label,
    "云果 · 完成亲密度 8 级事项",
  ]);
  expect(exclusiveHintLabels(bond, "furniture", "云果")).toEqual([label]);
});

test("友邻套组按多数来源 ID 归纳提示，不能合并同文、单项或并列来源", () => {
  const a = { sourceId: 153, label: "完成友邻事件" };
  const b = { sourceId: 178, label: "完成友邻事件" };
  expect(commonHintId([{ hints: [a] }, { hints: [b] }, { hints: null }])).toBeUndefined();
  expect(commonHintId([{ hints: [a] }, { hints: [a, b] }, { hints: null }])).toBe(153);
  expect(commonHintId([{ hints: [a, b] }, { hints: [a, b] }])).toBeUndefined();
  expect(commonHintId([{ hints: [a] }])).toBeUndefined();
});
