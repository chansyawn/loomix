import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultParseSearch,
  defaultStringifySearch,
} from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import {
  compactClothingSearch,
  compactClothingSearchMiddleware,
  clothingSearchSchema,
  emptyQuery,
  updateViewQuery,
} from "./search";

function setup(initialEntry = "/clothing") {
  const root = createRootRoute({ validateSearch: z.object({ lang: z.string().optional() }) });
  const clothing = createRoute({
    getParentRoute: () => root,
    path: "/clothing",
    validateSearch: clothingSearchSchema,
    search: { middlewares: [compactClothingSearchMiddleware] },
  });
  const history = createMemoryHistory({ initialEntries: [initialEntry] });
  const router = createRouter({
    routeTree: root.addChildren([clothing]),
    history,
  });
  return { router };
}

describe("compact clothing URLs", () => {
  it("omits all defaults and only serializes meaningful nested fields", () => {
    const { router } = setup();
    const empty = router.buildLocation({
      to: "/clothing",
      from: "/clothing",
      search: clothingSearchSchema.parse({}),
    });
    expect(empty.href).toBe("/clothing");
    expect(clothingSearchSchema.parse(defaultParseSearch(empty.searchStr)).view).toBe("items");
    const selected = router.buildLocation({
      to: "/clothing",
      from: "/clothing",
      search: clothingSearchSchema.parse({
        items: { q: "桌", colors: ["20024"], sort: "rarity-desc" },
      }),
    });
    expect(defaultParseSearch(selected.searchStr)).toEqual({
      items: { q: "桌", sort: "rarity-desc", colors: ["20024"] },
    });
  });

  it("round trips through URL encoding and compacts idempotently", () => {
    const search = clothingSearchSchema.parse({
      view: "outfits",
      items: {
        q: '桌 & + # ? "',
        categories: ["504"],
        colors: ["20024"],
        outfits: ["__ungrouped"],
      },
      appearances: { q: "卷发", categories: ["508"], sort: "name-desc" },
      outfits: { q: "套装", rarities: ["__missing", "2"], sort: "name-asc" },
    });
    const compact = compactClothingSearch(search);
    const restored = clothingSearchSchema.parse(
      defaultParseSearch(defaultStringifySearch(compact)),
    );
    expect(restored).toEqual(search);
    expect(compactClothingSearch(compact)).toEqual(compact);
  });

  it("preserves parent parameters while stripping unsupported clothing fields", async () => {
    const { router } = setup(
      `/clothing${defaultStringifySearch({ lang: "zh", items: { categories: ["504"], page: 4 } })}`,
    );
    await router.load();
    const location = router.buildLocation({
      to: "/clothing",
      from: "/clothing",
      search: (previous) => ({ ...previous, ...clothingSearchSchema.parse(previous) }),
    });
    expect(defaultParseSearch(location.searchStr)).toEqual({
      lang: "zh",
      items: { categories: ["504"] },
    });
  });

  it("友邻服饰可直达且切换标签后恢复独立查询条件", async () => {
    const { router } = setup(
      `/clothing${defaultStringifySearch({
        view: "neighborOutfit",
        items: { q: "毛衣" },
        neighborOutfit: {
          q: "丰年",
          categories: ["6"],
          sort: "rarity-desc",
          styles: ["古典"],
        },
      })}`,
    );
    await router.load();
    const location = router.buildLocation({
      to: "/clothing",
      from: "/clothing",
      search: (previous) => ({ ...clothingSearchSchema.parse(previous), view: "items" }),
    });
    const expected = { q: "丰年", categories: ["6"], sort: "rarity-desc" };
    expect(defaultParseSearch(location.searchStr)).toEqual({
      items: { q: "毛衣" },
      neighborOutfit: expected,
    });
    const restored = clothingSearchSchema.parse({
      ...defaultParseSearch(location.searchStr),
      view: "neighborOutfit",
    });
    expect(restored.neighborOutfit).toMatchObject(expected);
    expect(updateViewQuery(restored, { q: "云果" }).items.q).toBe("毛衣");
    expect(compactClothingSearch(restored).view).toBe("neighborOutfit");
  });

  it("工具皮肤保留独立查询，清空后只移除该查询参数", async () => {
    const { router } = setup(
      `/clothing${defaultStringifySearch({
        lang: "zh",
        view: "toolSkins",
        layout: "table",
        items: { q: "毛衣" },
        toolSkins: { q: "水壶", rarities: ["1"], sort: "rarity-desc", categories: ["511"] },
      })}`,
    );
    await router.load();
    expect(router.state.location.search.view).toBe("toolSkins");
    const switched = router.buildLocation({
      to: "/clothing",
      search: (previous) => ({
        ...previous,
        ...clothingSearchSchema.parse(previous),
        view: "items",
      }),
    });
    expect(defaultParseSearch(switched.searchStr)).toEqual({
      lang: "zh",
      layout: "table",
      items: { q: "毛衣" },
      toolSkins: { q: "水壶", rarities: ["1"], sort: "rarity-desc" },
    });
    const cleared = router.buildLocation({
      to: "/clothing",
      search: (previous) => ({
        ...previous,
        ...clothingSearchSchema.parse(previous),
        toolSkins: emptyQuery(),
      }),
    });
    expect(defaultParseSearch(cleared.searchStr)).toEqual({
      lang: "zh",
      view: "toolSkins",
      layout: "table",
      items: { q: "毛衣" },
    });
  });
});

describe("layout URL overrides", () => {
  it.each(["grid", "table"] as const)(
    "preserves explicit %s layout through URLs and query updates",
    (layout) => {
      const { router } = setup();
      const search = clothingSearchSchema.parse({ layout, items: { q: "测试" } });
      const compact = compactClothingSearch(search);
      expect(
        clothingSearchSchema.parse(defaultParseSearch(defaultStringifySearch(compact))),
      ).toEqual(search);
      const location = router.buildLocation({ to: "/clothing", search });
      expect(defaultParseSearch(location.searchStr)).toMatchObject({ layout });
      const cleared = router.buildLocation({
        to: "/clothing",
        search: clothingSearchSchema.parse({ ...search, items: {} }),
      });
      expect(defaultParseSearch(cleared.searchStr)).toEqual({ layout });
    },
  );
  it("omits absent and malformed layouts so local preferences can apply", () => {
    for (const layout of [undefined, null, "bad", 42, []]) {
      const parsed = clothingSearchSchema.parse({ layout });
      expect(parsed.layout).toBeUndefined();
      expect(compactClothingSearch(parsed).layout).toBeUndefined();
    }
  });
});
