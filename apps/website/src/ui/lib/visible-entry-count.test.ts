import { expect, test } from "vite-plus/test";
import { visibleEntryCount } from "./visible-entry-count";

test("一行恰好放下所有条目时不为浮层按钮占位", () => {
  expect(visibleEntryCount([64, 20], 100, 16, 36, 1)).toBe(2);
  expect(visibleEntryCount([], 100, 16, 36, 1)).toBe(0);
});

test("溢出时在完整条目之后为按钮和间距留出空间", () => {
  expect(visibleEntryCount([64, 20, 72], 136, 8, 36, 1)).toBe(2);
  expect(visibleEntryCount([64, 20, 72], 135.5, 8, 36, 1)).toBe(1);
  expect(visibleEntryCount([64, 72], 100, 8, 36, 1)).toBe(0);
  expect(visibleEntryCount([120], 100, 8, 36, 1)).toBe(0);
});

test("第二行放得下全部内容时保留最后一个条目", () => {
  expect(visibleEntryCount([92, 56, 36], 100, 8, 36, 2)).toBe(3);
  expect(visibleEntryCount([100, 100], 100, 8, 36, 2)).toBe(2);
});

test("两行折叠只在末行给按钮留位，条目保持原顺序", () => {
  const widths = [92, 56, 36, 48, 12];
  expect(visibleEntryCount(widths, 100, 8, 36, 2)).toBe(2);
  expect(visibleEntryCount(widths, 99.5, 8, 36, 2)).toBe(1);
  expect(visibleEntryCount([100, 100, 20], 100, 8, 36, 2)).toBe(1);
  expect(visibleEntryCount([40, 44, 32, 40, 36], 100, 8, 36, 2)).toBe(3);
});
