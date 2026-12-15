import { expect, test } from "vite-plus/test";
import { locales, resourceLocale } from "../localization/locales";
import { datasetResponse } from "./datasets";

const base = "https://assets.loomix.fun/releases/example/";

test.each(locales)("资料集入口按当前发布版本跳转 %s", (locale) => {
  const response = datasetResponse(`/datasets/${locale.toLowerCase()}.json`, "GET", base);
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe(`${base}${resourceLocale(locale)}/dataset.json`);
  expect(response.headers.get("cache-control")).toBe("no-store");
});

test("简体中文 HEAD 请求映射至本地 zh-CN 资料", () => {
  const response = datasetResponse("/datasets/zh-hans.json", "HEAD", "/resources/");
  expect(response.headers.get("location")).toBe("/resources/zh-CN/dataset.json");
  expect(response.body).toBeNull();
});

test("拒绝未知语言、任意文件和写入请求", () => {
  for (const path of ["/datasets/unknown.json", "/datasets/en/other.json", "/datasets/"])
    expect(datasetResponse(path, "GET", base).status).toBe(404);
  const response = datasetResponse("/datasets/en.json", "POST", base);
  expect(response.status).toBe(405);
  expect(response.headers.get("allow")).toBe("GET, HEAD");
});
