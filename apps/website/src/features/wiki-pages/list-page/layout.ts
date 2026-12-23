import { z } from "zod";

export const layoutSchema = z.enum(["grid", "table"]);
export type ListLayout = z.output<typeof layoutSchema>;
export const layoutParam = layoutSchema.catch("grid").default("grid");

export function listNavigation<Search extends { layout: string }>(
  current: Search,
  update: Search | ((previous: Search) => Search),
  replace = false,
) {
  const target = typeof update === "function" ? update(current) : update;
  const layoutChanged = target.layout !== current.layout;
  return {
    search: update,
    replace: layoutChanged || replace,
    resetScroll: layoutChanged || target.layout !== "table",
  };
}
