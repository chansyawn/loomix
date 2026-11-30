import { describe, expect, it } from "vite-plus/test";
import { catalogItem, omnidexNavigation } from "../layout/navigation";
import { desktopApps, widgets } from "./desktop-items";
import { desktopLayouts, layoutTiles } from "./desktop-layout";

describe("首页桌面布局", () => {
  it("每一档完整且无重复，组件占格均能容纳", () => {
    for (const layout of desktopLayouts) {
      const tiles = layoutTiles(layout);
      const apps = tiles.filter((tile) => "to" in tile);
      const slots = tiles.filter((tile) => "family" in tile);
      expect(apps.map((app) => app.to).sort()).toEqual(
        [...new Set(desktopApps.map((app) => app.to))].sort(),
      );
      expect(slots.map((slot) => slot.id).sort()).toEqual(Object.keys(widgets).sort());
      for (const slot of slots) {
        expect(slot.columns).toBeGreaterThan(0);
        expect(slot.columns).toBeLessThanOrEqual(layout.columns);
        expect(slot.rows).toBeGreaterThan(0);
      }
    }
  });

  it("万象收藏进入全部，各子分类独立进入对应页面", () => {
    for (const item of omnidexNavigation.items) {
      expect(desktopApps.filter((app) => app.to === item.to).map((app) => app.title)).toEqual([
        item.to === catalogItem.to ? omnidexNavigation.title : item.title,
      ]);
    }
  });

  it("近期活动在窄屏占满底部，在宽屏固定于右侧", () => {
    for (const layout of desktopLayouts) {
      const tile = layoutTiles(layout).at(-1);
      expect(tile).toMatchObject({ id: "recentActivity", family: "list" });
      if (layout.columns < 6) {
        expect(tile).toMatchObject({ columns: layout.columns });
        expect(tile).not.toHaveProperty("placement");
      } else {
        expect(tile).toMatchObject({ columns: layout.columns / 3, placement: "right" });
      }
    }
  });

  it("显式排列的 App 从其余入口中排除", () => {
    const tiles = layoutTiles({ ...desktopLayouts[0], slots: ["remainingApps", "/catalog"] });
    expect(tiles.at(-1)).toMatchObject({ to: "/catalog" });
    expect(tiles).toHaveLength(desktopApps.length);
  });
});
