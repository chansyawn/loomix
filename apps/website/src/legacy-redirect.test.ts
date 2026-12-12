import { expect, test } from "vite-plus/test";
import { legacyRedirect } from "./legacy-redirect";

test.each([
  ["/catalog", "/omnidex"],
  ["/catalog/41002/?q=a%20b&q=c", "/omnidex/41002?q=a%20b&q=c"],
  ["/zh-hans/catalog", "/zh-hans/omnidex"],
  ["/zh-hant/dress-up?view=toolSkins", "/zh-hant/clothing?view=toolSkins"],
  ["/en/starsea/islets/42", "/en/islets/42"],
  ["/ja/catalog/", "/ja/omnidex"],
])("永久迁移 %s，保留原有语言前缀和查询参数", (source, target) => {
  for (const method of ["GET", "HEAD"]) {
    const response = legacyRedirect(method, new URL(source, "https://loomix.fun"));
    expect(response?.status).toBe(308);
    expect(response?.headers.get("Location")).toBe(target);
  }
});

test.each([
  "/en/omnidex/42",
  "/clothing",
  "/islets/42",
  "/starsea",
  "/catalog/42/extra",
  "/dress-up/42",
  "/catalogue",
  "/resources/catalog",
])("不拦截 %s", (path) => {
  expect(legacyRedirect("GET", new URL(path, "https://loomix.fun"))).toBeUndefined();
});

test("不转发写请求", () => {
  expect(legacyRedirect("POST", new URL("https://loomix.fun/catalog"))).toBeUndefined();
});
