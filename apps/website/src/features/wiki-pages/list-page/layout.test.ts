import { expect, test } from "vite-plus/test";
import { layouts, listNavigation, shouldResetListScroll, type ListLayout } from "./layout";

test("路由根据目标布局决定是否重置页面滚动", () => {
  const current: { layout: ListLayout } = { layout: "table" };
  const grid = listNavigation(layouts.omnidex, current, () => ({ layout: "grid" }), true);
  expect(grid.resetScroll).toBe(true);
  expect(grid.replace).toBe(true);
  expect(listNavigation(layouts.omnidex, { layout: "grid" }, current).resetScroll).toBe(false);
});

test("万象收藏共享布局，独立功能不受影响，显式布局不写入偏好", () => {
  layouts.omnidex.set("table");
  try {
    expect(shouldResetListScroll(layouts.omnidex)).toBe(false);
    expect(shouldResetListScroll(layouts.omnidex, "grid")).toBe(true);
    expect(layouts.omnidex.getSnapshot()).toBe("table");
    for (const group of ["neighbors", "vignettes"] as const) {
      expect(shouldResetListScroll(layouts[group])).toBe(true);
      expect(shouldResetListScroll(layouts[group], "table")).toBe(false);
      expect(layouts[group].getSnapshot()).toBe("grid");
    }
  } finally {
    layouts.omnidex.reset();
  }
});
