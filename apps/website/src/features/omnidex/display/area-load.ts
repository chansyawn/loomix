import { m } from "@/paraglide/messages.js";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import type { ListSort } from "@/features/wiki-pages/list-page/sort";
import { numericColumn } from "@/features/wiki-pages/list-page/table-columns";

export function areaLoadColumn<Row extends object>(label = m.area_load()) {
  return numericColumn<Row>("areaLoad", label, "attribute", (row) =>
    "areaLoad" in row && typeof row.areaLoad === "number" ? formatCount(row.areaLoad) : null,
  );
}

export function areaLoadSubtitle(value: number | null | undefined, sort: ListSort) {
  if (value == null || !sort.startsWith("areaLoad-")) return null;
  return m.load_value({ value: formatCount(value) });
}
