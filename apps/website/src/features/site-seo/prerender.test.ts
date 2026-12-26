import { expect, test } from "vite-plus/test";
import { locales } from "../localization/locales";
import { prerenderFile, prerenderPages } from "./prerender";

test.each(locales)("%s 默认入口与可见商店可读取构建产物", (locale) => {
  const pages = prerenderPages({ locale, shopPaths: ["/shops/glenns-goods"] });
  const prefix = `/${locale.toLowerCase()}`;
  const paths = pages.map(({ path }) => path);
  expect(paths).toContain(`${prefix}/omnidex`);
  expect(paths).toContain(`${prefix}/shops/glenns-goods`);
  expect(paths).not.toContain(`${prefix}/shops/giftarium`);
  for (const { path, prerender } of pages) {
    const url = new URL(path, "https://loomix.fun");
    expect(prerenderFile("GET", url)).toBe(prerender.outputPath);
    expect(prerenderFile("HEAD", url)).toBe(prerender.outputPath);
    expect(prerenderFile("POST", url)).toBeUndefined();
    url.search = "?q=abc";
    expect(prerenderFile("GET", url)).toBeUndefined();
  }
});

test.each(["?utm_source=ego&utm_medium=link", "?gclid=1&fbclid=2", "?q=&utm_campaign=a"])(
  "仅跟踪参数或空搜索复用默认入口 %s",
  (search) => {
    const url = new URL(`/zh-hans/omnidex${search}`, "https://loomix.fun");
    expect(prerenderFile("GET", url)).toBe("/_prerender/zh-hans/omnidex.html");
    expect(prerenderFile("HEAD", url)).toBe("/_prerender/zh-hans/omnidex.html");
  },
);

test.each([
  "/zh-hans/omnidex?utm_source=ego&q=shougong",
  "/zh-hans/omnidex?q=&q=abc",
  "/zh-hans/omnidex?utm_unknown=1",
  "/en/shops/glenns-goods?sort=name&gclid=123",
  "/",
  "/zh-hans",
  "/zh-hans/seasons",
  "/omnidex",
  "/zh-hans/omnidex/1101",
  "/en/shops",
  "/en/shops/unknown",
  "/en/shops/glenns-goods/",
  "/en/plants?view=seeds",
  "/unknown/flowers",
])("动态页面和重定向不读取预渲染文件 %s", (path) => {
  expect(prerenderFile("GET", new URL(path, "https://loomix.fun"))).toBeUndefined();
});
