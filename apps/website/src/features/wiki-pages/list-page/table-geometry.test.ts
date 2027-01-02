import { expect, it } from "vite-plus/test";
import { fitTableColumns, resizedTableOffset, tableScrollTarget } from "./table-geometry";

it("窄屏种子表格给箭头留出整列边界，末列占满余宽", () => {
  const widths = [167, ...fitTableColumns([280, 120, 120], 181, 32)];
  expect(widths).toEqual([167, 149, 149, 181]);
  expect(tableScrollTarget(widths, 348, 0, 1, 32)).toBe(149);
  expect(tableScrollTarget(widths, 348, 149, 1, 32)).toBe(298);
  expect(tableScrollTarget(widths, 348, 298, -1, 32)).toBe(149);
});

it("末屏不足时保留上一屏的完整列，往返仍按相同边界停靠", () => {
  const widths = [160, ...fitTableColumns([120, 120, 120, 120, 120], 300, 32)];
  expect(widths).toEqual([160, 134, 134, 134, 134, 166]);
  expect(tableScrollTarget(widths, 460, 0, 1, 32)).toBe(268);
  expect(tableScrollTarget(widths, 460, 268, 1, 32)).toBe(402);
  expect(tableScrollTarget(widths, 460, 402, -1, 32)).toBe(268);
  expect(tableScrollTarget(widths, 460, 268, -1, 32)).toBe(0);
});

it("可完整展示或仅有一列时沿用原始表格布局", () => {
  expect(fitTableColumns([84, 76], 160, 32)).toEqual([]);
  expect(fitTableColumns([280], 160, 32)).toEqual([]);
});

it("仅溢出一个箭头以内时均摊差值，不为几个像素单独翻页", () => {
  expect(fitTableColumns([120, 80, 160, 120], 478, 32)).toEqual([119.5, 79.5, 159.5, 119.5]);
});

it("手动滚到半列时，箭头回到相邻的完整分组", () => {
  const widths = [160, ...fitTableColumns([120, 120, 120, 120, 120], 300, 32)];
  expect(tableScrollTarget(widths, 460, 150, 1, 32)).toBe(268);
  expect(tableScrollTarget(widths, 460, 150, -1, 32)).toBe(0);
  expect(tableScrollTarget(widths, 460, 351, -1, 32)).toBe(268);
});

it("宽度变化后保留正在阅读的列，原本在末屏时保持贴右", () => {
  const columns = [120, 120, 120, 120, 120];
  const previous = fitTableColumns(columns, 181, 32);
  const fitted = fitTableColumns(columns, 300, 32);
  expect(resizedTableOffset(previous, fitted, 298, 300, 32, false)).toBe(268);
  expect(resizedTableOffset(previous, fitted, 596, 300, 32, true)).toBe(402);
  expect(resizedTableOffset(previous, [], 596, 700, 32, true)).toBe(0);
});

it("固定首列后按完整列翻动，最后一屏贴齐表格末尾", () => {
  const widths = [144, 80, 120, 80, 96, 152];
  expect(tableScrollTarget(widths, 348, 0, 1)).toBe(200);
  expect(tableScrollTarget(widths, 348, 200, 1)).toBe(324);
  expect(tableScrollTarget(widths, 348, 324, -1)).toBe(200);
  expect(tableScrollTarget(widths, 348, 200, -1)).toBe(0);
  expect(tableScrollTarget(widths, 800, 0, 1)).toBe(0);
});

it("翻列时避开右箭头，末屏用完整宽度展示最后一列", () => {
  const widths = [144, 80, 120, 80, 96, 152];
  expect(tableScrollTarget(widths, 348, 0, 1, 32)).toBe(80);
  expect(tableScrollTarget(widths, 348, 80, 1, 32)).toBe(200);
  expect(tableScrollTarget(widths, 348, 200, 1, 32)).toBe(324);
  expect(tableScrollTarget(widths, 348, 324, -1, 32)).toBe(200);
  expect(tableScrollTarget(widths, 348, 200, -1, 32)).toBe(80);
  expect(tableScrollTarget(widths, 348, 80, -1, 32)).toBe(0);
});

it("超宽列分段阅读，从手动滚动的位置继续时不会跳过一段", () => {
  const widths = [160, 100, 460, 96];
  expect(tableScrollTarget(widths, 360, 0, 1)).toBe(100);
  expect(tableScrollTarget(widths, 360, 100, 1)).toBe(280);
  expect(tableScrollTarget(widths, 360, 390, -1)).toBe(210);
  expect(tableScrollTarget(widths, 360, 210, -1)).toBe(100);
});

it("隐藏列不占用横向分页宽度", () => {
  expect(fitTableColumns([132, 0, 132], 280, 32)).toEqual([]);
  const [first, last] = fitTableColumns([132, 132], 220, 32);
  expect(fitTableColumns([132, 0, 132], 220, 32)).toEqual([first, 0, last]);
});
