import { expect, it } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { homeItem, primaryNavigation } from "@/features/site-shell/navigation";
import { toolsNavigation } from "@/features/site-shell/tools-navigation";
import { omnidexNavigation } from "@/features/omnidex/list-navigation";
import { desktopSections } from "./desktop-items";
import { appArtwork } from "@/features/site-shell/app-artwork";

function desktopApps() {
  return desktopSections("cn").flatMap((section) => section.apps);
}

it("首页按导航顺序分章，每个入口只出现一次", () => {
  const sections = desktopSections("cn");
  expect(sections.map(({ title }) => title)).toEqual(["探索谷地", "万象收藏", "谷地工具"]);
  expect(sections.map(({ apps }) => apps.map(({ id }) => id))).toEqual([
    primaryNavigation.filter((item) => item.to !== homeItem.to).map(({ to }) => to),
    omnidexNavigation.items.map(({ to }) => to),
    [
      ...toolsNavigation.items.map(({ to }) => to),
      ...toolsNavigation.externalItems("cn").map(({ id }) => id),
    ],
  ]);
  const ids = desktopApps().map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
});

it("站内工具在首页与搜索中共用彩色应用图标", () => {
  for (const tool of toolsNavigation.items) {
    expect(appArtwork(tool.to)).toBeTruthy();
    expect(desktopApps().find((item) => item.id === tool.to)?.artwork).toEqual(appArtwork(tool.to));
  }
});

it.each([
  ["cn", "act.mihoyo.com", "hyg_cn", "米游社"],
  ["asia", "act.hoyoverse.com", "hyg_global", "HoYoLAB"],
] as const)("好星友市集按 %s 区服打开对应平台的外链", (server, host, game, platform) => {
  const tools = desktopSections(server).find((section) => section.id === "tools");
  const market = tools?.apps.find((item) => item.id === "starmigo-market");
  if (!market || !("link" in market)) throw new Error("缺少好星友市集外链");
  expect(market.title).toBe("好星友市集");
  expect(market.description).toContain(platform);
  expect(market.link).toMatchObject({ target: "_blank", rel: "noopener noreferrer" });
  const url = new URL(market.link.href);
  expect(url.hostname).toBe(host);
  expect(url.searchParams.get("game_biz")).toBe(game);
});

it("首页随语言切换使用短名称，侧栏保留完整名称", () => {
  const original = getLocale;
  try {
    overwriteGetLocale(() => "en");
    expect(desktopSections("cn")[0]?.title).toBe("Explore");
    const titles = () => Object.fromEntries(desktopApps().map(({ id, label }) => [id, label]));
    expect(titles()).toMatchObject({
      "/omnidex": "All",
      "/fertilizer": "Fertilizer",
      "/flowers": "Breeding",
      "/hair-dyeing": "Hair dye",
      "/miscellaneous": "Misc.",
      "starmigo-market": "Starmigo Market",
    });
    expect(toolsNavigation.items.find((item) => item.to === "/flowers")?.title).toBe(
      "Flower Breeding",
    );
    overwriteGetLocale(() => "es");
    expect(desktopApps().find((item) => item.id === "starmigo-market")).toMatchObject({
      title: "Mercado de amigos planetarios",
      label: "Mercado",
    });
    overwriteGetLocale(() => "ja");
    expect(titles()["/hair-dyeing"]).toBe("ヘアカラー");
  } finally {
    overwriteGetLocale(original);
  }
});

it("万象收藏首项使用短名称「全部」进入总览", () => {
  const collection = desktopSections("cn").find(({ id }) => id === "omnidex");
  expect(collection?.apps[0]).toMatchObject({ to: "/omnidex", label: "全部" });
});

it("服饰入口使用服饰路由和对应插图", () => {
  expect(desktopApps().find((app) => app.id === "/clothing")).toMatchObject({
    title: "服饰",
    artwork: { src: expect.stringContaining("clothing.webp") },
  });
});

it("每个首页入口都有对应的透明插图和底色", () => {
  for (const app of desktopApps()) {
    expect(app.artwork?.src).toContain(`${app.id}.webp`);
    expect(app.artwork?.color).toBeTruthy();
  }
});
