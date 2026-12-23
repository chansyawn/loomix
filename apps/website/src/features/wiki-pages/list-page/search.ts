import { z } from "zod";
import { layoutParam } from "./layout";

export const filterId = z.int().positive().nullable().catch(null).default(null);

export const searchTerm = z
  .union([z.string(), z.number(), z.boolean()])
  .transform(String)
  .catch("")
  .default("");

export function viewSearch<
  const Views extends Record<string, z.ZodType<object>> & { items: z.ZodType<object> },
>(schemas: Views) {
  const defaults = schemas.items.parse({}) as z.output<Views["items"]>;
  const view = z
    .enum(Object.keys(schemas) as (keyof Views & string)[])
    .catch("items")
    .default("items");
  return z.looseObject({ view, layout: layoutParam }).transform(({ view, layout, ...input }) => ({
    view,
    layout,
    ...defaults,
    ...schemas[view].parse(input),
  }));
}
