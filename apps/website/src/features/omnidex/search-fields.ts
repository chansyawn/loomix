import { z } from "zod";
import { m } from "@/paraglide/messages.js";

export const missing = "__missing";
export const ungrouped = "__ungrouped";

export const nameSortOptions = () => ({
  original: m.sort_original(),
  "name-asc": m.sort_name_asc(),
  "name-desc": m.sort_name_desc(),
});

export const sortOptions = () => ({
  ...nameSortOptions(),
  "quality-asc": m.sort_quality_asc(),
  "quality-desc": m.sort_quality_desc(),
});

export const sortField = z
  .enum(["original", "name-asc", "name-desc", "quality-asc", "quality-desc"])
  .catch("original")
  .default("original");

export function filterList(pattern: RegExp, extra?: string) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((values) => [
      ...new Set(
        values.filter(
          (value): value is string =>
            typeof value === "string" && (value === extra || pattern.test(value)),
        ),
      ),
    ])
    .default([]);
}

export const idList = filterList(/^[1-9]\d*$/);
export const optionalIdList = filterList(/^[1-9]\d*$/, missing);
export const membershipList = filterList(/^[1-9]\d*$/, ungrouped);
export const qualityList = filterList(/^[0-4]$/, missing);
