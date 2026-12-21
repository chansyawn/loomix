import { expect, it } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { toolsNavigation } from "@/features/site-shell/tools-navigation";
import { omnidexItem, omnidexNavigation } from "@/features/omnidex/list-navigation";
import { desktopApps } from "./desktop-items";
import { appArtwork } from "@/features/site-shell/app-artwork";

it("所有工具在首页与搜索中都有彩色应用图标", () => {
  for (const tool of toolsNavigation.items) {
    expect(appArtwork(tool.to)).toBeTruthy();
    expect(desktopApps().find((item) => item.to === tool.to)?.artwork).toEqual(appArtwork(tool.to));
  }
});

it("首页随语言切换使用短名称，侧栏保留完整名称", () => {
  const original = getLocale;
  try {
    overwriteGetLocale(() => "en");
    const titles = () => Object.fromEntries(desktopApps().map(({ to, title }) => [to, title]));
    expect(titles()).toMatchObject({
      "/fertilizer": "Fertilizer",
      "/flowers": "Breeding",
      "/hair-dyeing": "Hair dye",
      "/miscellaneous": "Misc.",
    });
    expect(toolsNavigation.items.find((item) => item.to === "/flowers")?.title).toBe(
      "Flower Breeding",
    );
    overwriteGetLocale(() => "ja");
    expect(titles()["/hair-dyeing"]).toBe("ヘアカラー");
  } finally {
    overwriteGetLocale(original);
  }
});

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
    artwork: { src: expect.stringContaining("clothing.webp") },
  });
});

it("每个首页入口都有对应的透明插图和底色", () => {
  for (const app of desktopApps()) {
    expect(app.artwork?.src).toContain(`${app.to}.webp`);
    expect(app.artwork?.color).toBeTruthy();
  }
});
