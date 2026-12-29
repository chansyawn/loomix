import { expect, test } from "vite-plus/test";
import { legacyRedirect } from "./legacy-redirect";

test.each([
  ["/collection/dishes/items/2010108", "/zh-hans/omnidex/2010108"],
  ["/zh-hans/collection/miscellany?view=items", "/zh-hans/miscellaneous"],
  ["/en/collection/furniture", "/en/furniture"],
  ["/collection/plants/items/52043/", "/zh-hans/omnidex/52043"],
  ["/collection/furniture/sets/3", "/zh-hans/omnidex/3"],
  ["/collection/plants/series/95100", "/zh-hans/omnidex/95100"],
  ["/collections/records/2010108", "/zh-hans/omnidex/2010108"],
  ["/collections/all", "/zh-hans/omnidex"],
  ["/catalog", "/omnidex"],
  ["/catalog/41002/?q=a%20b&q=c", "/omnidex/41002?q=a%20b&q=c"],
  ["/zh-hans/catalog", "/zh-hans/omnidex"],
  ["/zh-hant/dress-up?view=toolSkins", "/zh-hant/clothing?view=toolSkins"],
  ["/en/starsea/islets/42", "/en/islets/42"],
  ["/ja/catalog/", "/ja/omnidex"],
  ["/life-guide", "/handbook?view=guide"],
  ["/zh-hans/life-guide?page=15&input=touch", "/zh-hans/handbook?page=15&input=touch&view=guide"],
  ["/de/life-guide/?category=3&q=Erz&view=activities", "/de/handbook?category=3&q=Erz&view=guide"],
])("永久迁移 %s 到 %s", (source, target) => {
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
  "/zh-hans/handbook?view=guide",
  "/life-guide/15",
  "/catalog/42/extra",
  "/dress-up/42",
  "/catalogue",
  "/collection/unknown/items/42",
  "/collection/dishes/items/01",
  "/resources/catalog",
])("不拦截 %s", (path) => {
  expect(legacyRedirect("GET", new URL(path, "https://loomix.fun"))).toBeUndefined();
});

test("不转发写请求", () => {
  expect(legacyRedirect("POST", new URL("https://loomix.fun/catalog"))).toBeUndefined();
});
