import { z } from "zod";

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
  return z.looseObject({ view }).transform(({ view, ...input }) => ({
    view,
    ...defaults,
    ...schemas[view].parse(input),
  }));
}
