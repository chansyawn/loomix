import { expect, it } from "vite-plus/test";
import { catalogItem, omnidexNavigation } from "../layout/navigation";
import { desktopApps } from "./desktop-items";

it("万象收藏进入全部，各子分类独立进入对应页面", () => {
  for (const item of omnidexNavigation.items) {
    expect(desktopApps.filter((app) => app.to === item.to).map((app) => app.title)).toEqual([
      item.to === catalogItem.to ? omnidexNavigation.title : item.title,
    ]);
  }
});
