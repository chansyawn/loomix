import { z } from "zod";
import { createLocalPreference } from "@/lib/local-preference";
import { layoutSchema } from "@/features/wiki-pages/list-page/layout";

export const starseaLayoutSchema = z.enum([...layoutSchema.options, "map"]);
export const starseaLayout = createLocalPreference({
  key: "loomix:layout:starsea",
  version: 1,
  schema: starseaLayoutSchema,
  defaultValue: "grid",
});

export const mapLabels = createLocalPreference({
  key: "loomix:starsea:map-labels",
  version: 1,
  schema: z.boolean(),
  defaultValue: true,
});
