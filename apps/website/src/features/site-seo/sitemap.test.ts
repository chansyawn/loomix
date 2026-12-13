import { locales } from "@/features/localization/locales";
import { expect, test } from "vite-plus/test";
import { catalogSection, detailHead, pages, shopHead, staticPageHead } from "./head";
import { sitemapLocations, sitemapResponse } from "./sitemap";

const root = "https://loomix.fun/sitemap.xml";

test("根索引列出每种语言的站点地图", async () => {
  const response = await sitemapResponse(new Request(root));
  expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
  const xml = await response.text();
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  expect(locations).toEqual(
    locales.map((locale) => `https://loomix.fun/${locale.toLowerCase()}/sitemap.xml`),
  );
});

test("只收录独立页面，排除卡片和共用详情的搜索记录", () => {
  const locations = sitemapLocations(
    "en",
    [
      { kind: "item", itemKind: "dish", id: 1, name: "A" },
      { kind: "card", cardKind: "cookingRecipeItem", id: 2, targetId: 1, name: "B" },
      { kind: "collection", memberKind: "plant", id: 3, name: "C" },
      { kind: "flowerSeries", id: 3, name: "C" },
      { kind: "islet", id: 1, name: "D" },
      { kind: "neighbor", id: 1, name: "E" },
      { kind: "vignette", id: 1, name: "F" },
    ],
    ["/shops/glenns-goods"],
  );
  expect(locations.slice(Object.keys(pages).length)).toEqual(
    ["shops/glenns-goods", "omnidex/1", "omnidex/3", "islets/1", "neighbors/1", "vignettes/1"].map(
      (path) => `https://loomix.fun/en/${path}`,
    ),
  );
  expect(new Set(locations).size).toBe(locations.length);
});

test("公开入口的标题、分享地址和规范链接一致", () => {
  for (const path of Object.keys(pages) as (keyof typeof pages)[]) {
    const { links, meta } = staticPageHead(path);
    const canonical = links.find((link) => link.rel === "canonical")?.href;
    expect(links.filter((link) => link.rel === "alternate")).toHaveLength(locales.length);
    expect(meta).toContainEqual({ property: "og:url", content: canonical });
    expect(meta).toContainEqual({ property: "og:title", content: expect.stringMatching(/\S/) });
    expect(meta).toContainEqual({ name: "description", content: expect.stringMatching(/\S/) });
  }
});

test("图鉴、系列和商店标题按页面身份组合", () => {
  const cases = [
    [staticPageHead("/dishes"), "星布谷地菜谱大全｜种星手帐"],
    [
      detailHead("/omnidex/1", "甘蔬米酪", catalogSection("菜肴")),
      "甘蔬米酪 - 星布谷地菜肴图鉴｜种星手帐",
    ],
    [detailHead("/omnidex/2", "春水鱼游", "生物系列"), "春水鱼游 - 星布谷地生物系列｜种星手帐"],
    [shopHead("/shops/glenns-goods", "格连商店"), "格连商店 - 星布谷地商店｜种星手帐"],
  ] as const;
  for (const [{ meta }, title] of cases) {
    expect(meta).toContainEqual({ title });
    expect(meta).toContainEqual({ property: "og:title", content: title });
  }
});

test("HEAD 只返回响应头，拒绝写请求", async () => {
  const response = await sitemapResponse(new Request(root, { method: "HEAD" }));
  expect(await response.text()).toBe("");
  expect(response.status).toBe(200);
  expect((await sitemapResponse(new Request(root, { method: "POST" }))).status).toBe(405);
});
