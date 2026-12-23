import { z } from "zod";
import { createLocalPreference } from "@/lib/local-preference";
import { layoutSchema } from "@/features/wiki-pages/list-page/layout";

export const starseaLayoutSchema = z.enum([...layoutSchema.options, "map"]);
export const starseaLayout = createLocalPreference({
  key: "loomix:layout:starsea",
  schema: starseaLayoutSchema,
  defaultValue: "map",
});

export const lastStarseaRegion = createLocalPreference({
  key: "loomix:starsea:region",
  schema: z.int().positive().nullable(),
  defaultValue: null,
});
