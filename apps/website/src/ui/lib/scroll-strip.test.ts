import { expect, it } from "vite-plus/test";
import { stripRevealTarget, stripScrollTarget } from "./scroll-strip";

const items = [
  { start: 4, end: 72 },
  { start: 80, end: 152 },
  { start: 160, end: 236 },
  { start: 244, end: 324 },
  { start: 332, end: 372 },
  { start: 380, end: 460 },
  { start: 468, end: 524 },
];
const strip = { width: 240, inset: 36, limit: 288, offset: 0 };

it("按可见范围外的第一个标签翻动，首尾释放箭头占位", () => {
  expect(stripScrollTarget(items, strip, 1)).toBe(124);
  expect(stripScrollTarget(items, { ...strip, offset: 124 }, 1)).toBe(288);
  expect(stripScrollTarget(items, { ...strip, offset: 288 }, -1)).toBe(120);
  expect(stripScrollTarget(items, { ...strip, offset: 120 }, -1)).toBe(0);
});

it("从手动滚动的位置翻动时，优先露出被箭头遮住的条目", () => {
  expect(stripScrollTarget(items, { ...strip, offset: 96 }, 1)).toBe(208);
  expect(stripScrollTarget(items, { ...strip, offset: 96 }, -1)).toBe(0);
  expect(stripScrollTarget(items, { ...strip, limit: 0 }, 1)).toBe(0);
});

it("选中或聚焦时只移动必要的距离，已露出的条目保持原位", () => {
  expect(stripRevealTarget(items[2]!, strip)).toBe(32);
  const middle = { ...strip, offset: 124 };
  expect(stripRevealTarget(items[2]!, middle)).toBe(124);
  expect(stripRevealTarget(items[1]!, middle)).toBe(44);
  expect(stripRevealTarget(items[0]!, middle)).toBe(0);
  expect(stripRevealTarget(items[6]!, middle)).toBe(288);
});

it("超长条目分段浏览，重复聚焦时不会在两端来回跳动", () => {
  const long = { start: 4, end: 524 };
  expect(stripScrollTarget([long], strip, 1)).toBeCloseTo(151.2);
  expect(stripScrollTarget([long], { ...strip, offset: 288 }, -1)).toBeCloseTo(136.8);
  expect(stripRevealTarget(long, strip)).toBe(0);
  expect(stripRevealTarget(long, { ...strip, offset: 100 })).toBe(0);
});
