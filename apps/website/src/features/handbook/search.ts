import { stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { filterId } from "@/features/wiki-pages/list-page/search";
import { guideSearchSchema } from "./life-guide/search";
import { activityIds } from "./location";

const parameters = guideSearchSchema.extend({
  view: z.enum(["activities", "guide"]).catch("activities").default("activities"),
  activity: z.enum(activityIds).nullable().catch(null).default(null),
  source: filterId,
  item: filterId,
});

export type HandbookSearch = z.output<typeof parameters>;

export const handbookSearchSchema = parameters.transform((search): HandbookSearch => {
  if (search.view === "guide") return { ...search, activity: null, source: null, item: null };
  const { activity } = search;
  return {
    ...search,
    page: null,
    category: null,
    source: activity === "mining" || activity === "felling" ? search.source : null,
    item: activity ? search.item : null,
  };
});

export const handbookSearchMiddleware = stripSearchParams<HandbookSearch>(
  handbookSearchSchema.parse({}),
);
