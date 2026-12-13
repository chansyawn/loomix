import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultParseSearch,
} from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";
import { dishesSearchSchema, dishesSearchMiddleware } from "../search";
import { listOrigin } from "@/features/entry-relations/list-origin";
import { emptyIngredientsQuery, ingredientFiltersForTag, ingredientsQuerySchema } from "./search";

function setup() {
  const root = createRootRoute();
  const list = createRoute({
    getParentRoute: () => root,
    path: "/dishes",
    validateSearch: dishesSearchSchema,
    search: { middlewares: [dishesSearchMiddleware] },
  });
  const item = createRoute({ getParentRoute: () => root, path: "/omnidex/$id" });
  return createRouter({
    history: createMemoryHistory({
      initialEntries: ["/dishes?view=ingredients&q=番茄"],
    }),
    routeTree: root.addChildren([list, item]),
  });
}

describe("ingredient URL state", () => {
  it("normalizes malformed values and deduplicates positive safe category IDs", () => {
    expect(
      ingredientsQuerySchema.parse({
        q: {},
        sort: "bad",
        ingredientCategories: ["10", "10", 11, "01", "-1", "1e2", "9007199254740992", "31"],
      }),
    ).toEqual({ ...emptyIngredientsQuery(), ingredientCategories: ["10", "31"] });
  });
  it("builds an ingredient filter on the matching group parameter", () => {
    expect(ingredientFiltersForTag({ id: 11, group: "ingredientCategories" })).toEqual({
      ingredientCategories: ["11"],
    });
    expect(ingredientFiltersForTag({ id: 21, group: "ingredientColors" })).toEqual({
      ingredientColors: ["21"],
    });
  });

  it("keeps ingredient search origin across canonical item details and returns to the original history entry", async () => {
    const router = setup();
    await router.load();
    const initial = router.state.location;
    const origin = listOrigin(initial);
    const next = router.buildLocation({ to: "/omnidex/$id", params: { id: "1" } });
    router.history.push(next.href, { listOrigin: origin });
    await router.load();
    expect(router.state.location.pathname).toBe("/omnidex/1");
    const retained = listOrigin(router.state.location)!;
    expect(retained).toEqual(origin);
    expect(dishesSearchSchema.parse(defaultParseSearch(retained.href.split("?")[1])).q).toBe(
      "番茄",
    );
    router.history.go(retained.index - router.state.location.state.__TSR_index);
    await router.load();
    expect(router.state.location.href).toBe(initial.href);
    expect(router.state.location.state.__TSR_key).toBe(initial.state.__TSR_key);
  });
});
