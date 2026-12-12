import { z } from "zod";

export const missing = "__missing";
export const ungrouped = "__ungrouped";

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
export const rarityList = filterList(/^[0-4]$/, missing);
