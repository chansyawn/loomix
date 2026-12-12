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
  compactDressUpSearch,
  compactDressUpSearchMiddleware,
  dressUpSearchSchema,
  emptyQuery,
  updateViewQuery,
} from "./search";

function setup(initialEntry = "/dress-up") {
  const root = createRootRoute({ validateSearch: z.object({ lang: z.string().optional() }) });
  const dressUp = createRoute({
    getParentRoute: () => root,
    path: "/dress-up",
    validateSearch: dressUpSearchSchema,
    search: { middlewares: [compactDressUpSearchMiddleware] },
  });
  const history = createMemoryHistory({ initialEntries: [initialEntry] });
  const router = createRouter({
    routeTree: root.addChildren([dressUp]),
    history,
  });
  return { router };
}

describe("compact dressUp URLs", () => {
  it("omits all defaults and only serializes meaningful nested fields", () => {
    const { router } = setup();
    const empty = router.buildLocation({
      to: "/dress-up",
      from: "/dress-up",
      search: dressUpSearchSchema.parse({}),
    });
    expect(empty.href).toBe("/dress-up");
    expect(dressUpSearchSchema.parse(defaultParseSearch(empty.searchStr)).view).toBe("items");
    const selected = router.buildLocation({
      to: "/dress-up",
      from: "/dress-up",
      search: dressUpSearchSchema.parse({
        items: { q: "桌", colors: ["20024"], sort: "quality-desc" },
      }),
    });
    expect(defaultParseSearch(selected.searchStr)).toEqual({
      items: { q: "桌", sort: "quality-desc", colors: ["20024"] },
    });
  });

  it("round trips through URL encoding and compacts idempotently", () => {
    const search = dressUpSearchSchema.parse({
      view: "outfits",
      items: {
        q: '桌 & + # ? "',
        categories: ["504"],
        colors: ["20024"],
        outfits: ["__ungrouped"],
      },
      appearances: { q: "卷发", categories: ["508"], sort: "name-desc" },
      outfits: { q: "套装", qualities: ["__missing", "2"], sort: "name-asc" },
    });
    const compact = compactDressUpSearch(search);
    const restored = dressUpSearchSchema.parse(defaultParseSearch(defaultStringifySearch(compact)));
    expect(restored).toEqual(search);
    expect(compactDressUpSearch(compact)).toEqual(compact);
  });

  it("preserves parent parameters while stripping unsupported dressUp fields", async () => {
    const { router } = setup(
      `/dress-up${defaultStringifySearch({ lang: "zh", items: { categories: ["504"], page: 4 } })}`,
    );
    await router.load();
    const location = router.buildLocation({
      to: "/dress-up",
      from: "/dress-up",
      search: (previous) => ({ ...previous, ...dressUpSearchSchema.parse(previous) }),
    });
    expect(defaultParseSearch(location.searchStr)).toEqual({
      lang: "zh",
      items: { categories: ["504"] },
    });
  });

  it("友邻装扮可直达且切换标签后恢复独立查询条件", async () => {
    const { router } = setup(
      `/dress-up${defaultStringifySearch({
        view: "neighborOutfit",
        items: { q: "毛衣" },
        neighborOutfit: {
          q: "丰年",
          categories: ["6"],
          sort: "quality-desc",
          styles: ["古典"],
        },
      })}`,
    );
    await router.load();
    const location = router.buildLocation({
      to: "/dress-up",
      from: "/dress-up",
      search: (previous) => ({ ...dressUpSearchSchema.parse(previous), view: "items" }),
    });
    const expected = { q: "丰年", categories: ["6"], sort: "quality-desc" };
    expect(defaultParseSearch(location.searchStr)).toEqual({
      items: { q: "毛衣" },
      neighborOutfit: expected,
    });
    const restored = dressUpSearchSchema.parse({
      ...defaultParseSearch(location.searchStr),
      view: "neighborOutfit",
    });
    expect(restored.neighborOutfit).toMatchObject(expected);
    expect(updateViewQuery(restored, { q: "云果" }).items.q).toBe("毛衣");
    expect(compactDressUpSearch(restored).view).toBe("neighborOutfit");
  });

  it("工具皮肤保留独立查询，清空后只移除该查询参数", async () => {
    const { router } = setup(
      `/dress-up${defaultStringifySearch({
        lang: "zh",
        view: "toolSkins",
        layout: "table",
        items: { q: "毛衣" },
        toolSkins: { q: "水壶", qualities: ["1"], sort: "quality-desc", categories: ["511"] },
      })}`,
    );
    await router.load();
    expect(router.state.location.search.view).toBe("toolSkins");
    const switched = router.buildLocation({
      to: "/dress-up",
      search: (previous) => ({
        ...previous,
        ...dressUpSearchSchema.parse(previous),
        view: "items",
      }),
    });
    expect(defaultParseSearch(switched.searchStr)).toEqual({
      lang: "zh",
      layout: "table",
      items: { q: "毛衣" },
      toolSkins: { q: "水壶", qualities: ["1"], sort: "quality-desc" },
    });
    const cleared = router.buildLocation({
      to: "/dress-up",
      search: (previous) => ({
        ...previous,
        ...dressUpSearchSchema.parse(previous),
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
      const search = dressUpSearchSchema.parse({ layout, items: { q: "测试" } });
      const compact = compactDressUpSearch(search);
      expect(
        dressUpSearchSchema.parse(defaultParseSearch(defaultStringifySearch(compact))),
      ).toEqual(search);
      const location = router.buildLocation({ to: "/dress-up", search });
      expect(defaultParseSearch(location.searchStr)).toMatchObject({ layout });
      const cleared = router.buildLocation({
        to: "/dress-up",
        search: dressUpSearchSchema.parse({ ...search, items: {} }),
      });
      expect(defaultParseSearch(cleared.searchStr)).toEqual({ layout });
    },
  );
  it("omits absent and malformed layouts so local preferences can apply", () => {
    for (const layout of [undefined, null, "bad", 42, []]) {
      const parsed = dressUpSearchSchema.parse({ layout });
      expect(parsed.layout).toBeUndefined();
      expect(compactDressUpSearch(parsed).layout).toBeUndefined();
    }
  });
});
