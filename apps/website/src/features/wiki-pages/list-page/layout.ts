import { z } from "zod";
import { createLocalPreference, type LocalPreference } from "@/lib/local-preference";

export const layoutSchema = z.enum(["grid", "table"]);
export type ListLayout = z.output<typeof layoutSchema>;
export const layoutParam = layoutSchema.optional().catch(undefined);

function preference(group: string) {
  return createLocalPreference({
    key: `loomix:layout:${group}`,
    schema: layoutSchema,
    defaultValue: "grid",
  });
}

export const layouts = {
  omnidex: preference("omnidex"),
  neighbors: preference("neighbors"),
  vignettes: preference("vignettes"),
};

export function shouldResetListScroll<Layout extends string>(
  store: LocalPreference<Layout>,
  explicit?: Layout,
) {
  return (explicit ?? store.getSnapshot()) !== "table";
}

export function listNavigation<Search extends { layout?: ListLayout }>(
  store: LocalPreference<ListLayout>,
  current: Search,
  update: Search | ((previous: Search) => Search),
  replace = false,
) {
  const target = typeof update === "function" ? update(current) : update;
  return { search: update, replace, resetScroll: shouldResetListScroll(store, target.layout) };
}
