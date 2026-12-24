import { z } from "zod";

export const layoutSchema = z.enum(["grid", "table"]);
export type ListLayout = z.output<typeof layoutSchema>;
export const layoutParam = layoutSchema.catch("grid").default("grid");

export type ListSearchChange<Search> = (search: Search, replace?: boolean) => Promise<void>;

export function listNavigation<Search extends { layout: string }>(
  current: Search,
  target: Search,
  replace = false,
) {
  const layoutChanged = target.layout !== current.layout;
  return {
    search: target,
    replace: layoutChanged || replace,
    resetScroll: layoutChanged || target.layout !== "table",
  };
}
