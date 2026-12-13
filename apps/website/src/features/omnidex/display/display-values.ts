import { m } from "@/paraglide/messages.js";

export const displayValues = (
  values: readonly (string | { label: string })[] | null,
): string | null =>
  values
    ?.map((value) => (typeof value === "string" ? value : value.label))
    .join(m.clause_separator()) || null;
export function cardSubtitle(...values: (string | null | undefined)[]) {
  return [...new Set(values.filter((value) => value?.trim()))].slice(0, 2).join(" · ");
}
