import { z } from "zod";

export const missing = "__missing";
export const ungrouped = "__ungrouped";

export function filterList(accept: RegExp | ((value: string) => boolean), extra?: string) {
  const matches = typeof accept === "function" ? accept : (value: string) => accept.test(value);
  return z
    .array(z.unknown())
    .catch([])
    .transform((values) => [
      ...new Set(
        values.filter(
          (value): value is string =>
            typeof value === "string" && (value === extra || matches(value)),
        ),
      ),
    ])
    .default([]);
}

function isId(value: string) {
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

export const idList = filterList(isId);
export const optionalIdList = filterList(isId, missing);
export const membershipList = filterList(isId, ungrouped);
export const rarityList = filterList(/^[0-4]$/, missing);
