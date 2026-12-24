import { expect, test } from "vite-plus/test";
import { contrastRatio } from "./contrast";

test("不透明色对比度与前景、背景顺序无关", () => {
  expect(contrastRatio("#000000", "#ffffff")).toBe(21);
  expect(contrastRatio("#FFF", "#000")).toBe(21);
  expect(contrastRatio("#FFFFFF", "#777777")).toBeCloseTo(4.48);
  expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48);
  expect(contrastRatio("#123456", "#123456")).toBe(1);
});

test("不对透明或未解析的颜色给出比值", () => {
  expect(contrastRatio("#ffda79bf", "#000000")).toBeUndefined();
  expect(contrastRatio("", "#ffffff")).toBeUndefined();
});
