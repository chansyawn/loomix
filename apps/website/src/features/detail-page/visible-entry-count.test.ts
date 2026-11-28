import { expect, test } from "vite-plus/test";
import { visibleEntryCount } from "./visible-entry-count";

test("一行恰好放下所有条目时不为浮层按钮占位", () => {
  expect(visibleEntryCount([64, 20], 100, 16, 36)).toBe(2);
  expect(visibleEntryCount([], 100, 16, 36)).toBe(0);
});

test("溢出时在完整条目之后为按钮和间距留出空间", () => {
  expect(visibleEntryCount([64, 20, 72], 136, 8, 36)).toBe(2);
  expect(visibleEntryCount([64, 20, 72], 135.5, 8, 36)).toBe(1);
  expect(visibleEntryCount([64, 72], 100, 8, 36)).toBe(0);
  expect(visibleEntryCount([120], 100, 8, 36)).toBe(0);
});
