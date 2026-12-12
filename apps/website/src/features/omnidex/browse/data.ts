import { readWebsiteView } from "@/features/resources/views";
import type { OmnidexEntryRow, OmnidexIndex } from "../data/omnidex";
import { restoreOmnidexTagFilter } from "../tags";
import type { FilterOption } from "../filter-types";

export type OmnidexBrowseRow = Omit<
  OmnidexEntryRow,
  "record" | "colors" | "materialTags" | "styles"
> & {
  colors: string[];
  materialTags: string[];
  styles: string[];
};
export type OmnidexBrowse = { rows: readonly OmnidexBrowseRow[]; tags: OmnidexIndex["tags"] };

export function projectOmnidexBrowse({ rows, tags }: OmnidexIndex) {
  const { roots, ancestryByRecord, visibleValues } = tags.data;
  return {
    rows: rows.flatMap(({ record, colors, materialTags, styles, ...row }) =>
      "memberKind" in record
        ? []
        : [
            {
              ...row,
              colors: colors.map((tag) => tag.label),
              materialTags: materialTags.map((tag) => tag.label),
              styles: styles.map((tag) => tag.label),
            },
          ],
    ),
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

export async function loadOmnidexBrowse(): Promise<OmnidexBrowse> {
  return restoreOmnidexBrowse(
    await readWebsiteView<ReturnType<typeof projectOmnidexBrowse>>("omnidex/index"),
  );
}

export function restoreOmnidexBrowse({
  rows,
  tags,
}: ReturnType<typeof projectOmnidexBrowse>): OmnidexBrowse {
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
