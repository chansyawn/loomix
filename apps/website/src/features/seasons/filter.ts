import { m } from "@/paraglide/messages.js";
import type { FilterGroup } from "@/features/omnidex/filters/filter-types";
import type { SeasonTagged } from "./relations";

export function seasonValues(row: SeasonTagged) {
  return row.themeSeasons?.map(({ id }) => String(id)) ?? [];
}
export function distinctSeasons(rows: readonly SeasonTagged[]) {
  const marks = rows.flatMap((row) => row.themeSeasons ?? []);
  return [...new Map(marks.map((mark) => [mark.id, mark])).values()];
}
export function seasonFilter(rows: readonly SeasonTagged[]): FilterGroup<"themeSeasons"> {
  return {
    key: "themeSeasons",
    hideWhenEmpty: true,
    label: m.nav_seasons(),
    options: distinctSeasons(rows).map(({ id, name }) => ({ value: String(id), label: name })),
  };
}
