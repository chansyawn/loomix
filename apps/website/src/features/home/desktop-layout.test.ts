import { describe, expect, it } from "vite-plus/test";
import { catalogItem, omnidexNavigation } from "../layout/navigation";
import { desktopApps, widgets } from "./desktop-items";
import { desktopLayouts, layoutTiles } from "./desktop-layout";

describe("首页桌面布局", () => {
  it("各档按清单顺序展示，入口完整且组件占格均能容纳", () => {
    for (const layout of desktopLayouts) {
      const tiles = layoutTiles(layout);
      const apps = tiles.filter((tile) => "to" in tile);
      const slots = tiles.filter((tile) => "family" in tile);
      expect(tiles.map((tile) => ("to" in tile ? tile.to : tile))).toEqual(layout.slots);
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

  it("近期活动在三、四列排全宽末行，在六、九列接在首行 App 之后", () => {
    const [three, four, six, nine] = desktopLayouts;
    expect(three.slots.at(-1)).toMatchObject({ id: "recentActivity", columns: 3 });
    expect(four.slots.at(-1)).toMatchObject({ id: "recentActivity", columns: 4 });
    expect(six.slots[4]).toMatchObject({ id: "recentActivity", columns: 2, rows: 3 });
    expect(nine.slots[6]).toMatchObject({ id: "recentActivity", columns: 3, rows: 2 });
  });
});
