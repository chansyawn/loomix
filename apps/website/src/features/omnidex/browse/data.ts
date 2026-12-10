import { readWebsiteView, websiteViews } from "@/features/resources/views";
import type { CatalogEntryRow, CatalogIndex } from "../data/catalog";
import { loadCatalogIndex } from "../data/load-catalog";
import { restoreOmnidexTagFilter } from "../tags";
import type { FilterOption } from "../filter-types";

export type CatalogBrowseRow = Omit<CatalogEntryRow, "record"> & {
  record?: CatalogEntryRow["record"];
};
export type CatalogBrowse = { rows: readonly CatalogBrowseRow[]; tags: CatalogIndex["tags"] };

export function projectCatalogBrowse({ rows, tags }: CatalogIndex) {
  const { roots, ancestryByRecord, visibleValues } = tags.data;
  return {
    rows: rows.flatMap(({ record, ...row }) => ("memberKind" in record ? [] : [row])),
    tags: {
      roots,
      ancestryByRecord: new Map(
        [...ancestryByRecord].flatMap(([id, values]) => {
          const visible = new Set([...values].filter((value) => visibleValues.has(value)));
          return visible.size ? [[id, visible] as const] : [];
        }),
      ),
    },
  };
}

export async function loadCatalogBrowse(): Promise<CatalogBrowse> {
  if (!websiteViews) return loadCatalogIndex();
  const { rows, tags } =
    await readWebsiteView<ReturnType<typeof projectCatalogBrowse>>("lists/catalog");
  const optionsById = new Map<number, FilterOption>();
  const walk = (option: FilterOption) => {
    optionsById.set(Number(option.value), option);
    option.children?.forEach(walk);
  };
  tags.roots.forEach(walk);
  return {
    rows,
    tags: restoreOmnidexTagFilter({
      ...tags,
      optionsById,
      visibleIds: new Set(optionsById.keys()),
      visibleValues: new Set([...optionsById.keys()].map(String)),
    }),
  };
}
