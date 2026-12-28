import { stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { gatheringSearchSchema } from "./activities/gathering/search";
import { guideSearchSchema } from "./life-guide/search";
import { activityIds } from "./location";

const parameters = guideSearchSchema.extend({
  view: z.enum(["activities", "guide"]).catch("activities").default("activities"),
  activity: z.enum(activityIds).nullable().catch(null).default(null),
  ...gatheringSearchSchema.shape,
});

export type HandbookSearch = z.output<typeof parameters>;

const guideDefaults = guideSearchSchema.omit({ q: true }).parse({});
const gatheringDefaults = gatheringSearchSchema.parse({});

export const handbookSearchSchema = parameters.transform((search): HandbookSearch => {
  if (search.view === "guide") return { ...search, activity: null, ...gatheringDefaults };
  return {
    ...search,
    ...guideDefaults,
    ...(search.activity === "felling" || search.activity === "mining" ? {} : gatheringDefaults),
  };
});

export const handbookSearchMiddleware = stripSearchParams<HandbookSearch>(
  handbookSearchSchema.parse({}),
);
