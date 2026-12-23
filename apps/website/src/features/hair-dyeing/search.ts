import { stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import type { DyeSelection } from "./selection";

export const dyeingSearchSchema = z.object({
  view: z.enum(["color", "flower"]).catch("color").default("color"),
  flowers: z
    .array(z.int().positive().optional().catch(undefined))
    .catch([])
    .transform((ids) => [...new Set(ids.filter((id) => id !== undefined))])
    .default([]),
});
export type DyeingSearch = z.output<typeof dyeingSearchSchema>;
export const dyeingSearchMiddleware = stripSearchParams<DyeingSearch>(dyeingSearchSchema.parse({}));

export function dyeingSearchFor(
  view: DyeingSearch["view"],
  { first, second }: DyeSelection,
  initial: DyeSelection,
): DyeingSearch {
  const isDefault = first.id === initial.first.id && second?.id === initial.second?.id;
  return { view, flowers: isDefault ? [] : second ? [first.id, second.id] : [first.id] };
}
