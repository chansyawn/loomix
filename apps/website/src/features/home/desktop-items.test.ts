import { expect, it } from "vite-plus/test";
import { omnidexItem, omnidexNavigation } from "../omnidex/list-navigation";
import { desktopApps } from "./desktop-items";

it("万象收藏进入全部，各子分类独立进入对应页面", () => {
  for (const item of omnidexNavigation.items) {
    expect(
      desktopApps()
        .filter((app) => app.to === item.to)
        .map((app) => app.title),
    ).toEqual([item.to === omnidexItem.to ? omnidexNavigation.title : item.title]);
  }
});

it("服饰入口使用服饰路由和对应插图", () => {
  expect(desktopApps().find((app) => app.to === "/clothing")).toMatchObject({
    title: "服饰",
    artwork: expect.stringContaining("clothing.webp"),
  });
});
