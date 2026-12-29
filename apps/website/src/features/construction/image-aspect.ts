import type { Pattern } from "./data";

// 路由等待资料时也要确定图位，避免为占位提前加载完整详情页。
export function patternImageAspect(view: Pattern["view"]) {
  return view === "roads" ? "aspect-square" : "aspect-2/1";
}
