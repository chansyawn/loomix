import { z } from "zod";
import { createLocalPreference } from "@/lib/local-preference";

const layoutSchema = z.enum(["grid", "table"]);
export type ListLayout = z.output<typeof layoutSchema>;
export const layoutParam = layoutSchema.optional().catch(undefined);

function preference(group: string) {
  return createLocalPreference({
    key: `loomix:layout:${group}`,
    version: 1,
    schema: layoutSchema,
    defaultValue: "grid",
  });
}

export const layouts = {
  omnidex: preference("omnidex"),
  neighbors: preference("neighbors"),
  vignettes: preference("vignettes"),
  starsea: preference("starsea"),
};
export type LayoutGroup = keyof typeof layouts;

export function shouldResetListScroll(group: LayoutGroup, explicit?: ListLayout) {
  return (explicit ?? layouts[group].getSnapshot()) === "grid";
}
