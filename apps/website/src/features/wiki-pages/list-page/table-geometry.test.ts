import { expect, it } from "vite-plus/test";
import { tableScrollTarget } from "./table-geometry";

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
