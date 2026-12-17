import { expect, test } from "vite-plus/test";
import { layouts, shouldResetListScroll } from "./layout";

test("万象收藏共享布局，独立功能不受影响，显式布局不写入偏好", () => {
  layouts.omnidex.set("table");
  try {
    expect(shouldResetListScroll("omnidex")).toBe(false);
    expect(shouldResetListScroll("omnidex", "grid")).toBe(true);
    expect(layouts.omnidex.getSnapshot()).toBe("table");
    for (const group of ["neighbors", "vignettes", "starsea"] as const) {
      expect(shouldResetListScroll(group)).toBe(true);
      expect(shouldResetListScroll(group, "table")).toBe(false);
      expect(layouts[group].getSnapshot()).toBe("grid");
    }
  } finally {
    layouts.omnidex.reset();
  }
});
