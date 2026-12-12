import type { ConceptImageIndex } from "./data/concept-images.ts";
import type { GameplayTag, GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { FilterOption } from "./filter-types";
import { dressUpPartName } from "./dress-up/part-icon.ts";
import { disambiguateTagLabels } from "./data/tag-facets.ts";

export type TagMatchMode = "and" | "or";

export function visibleTagIds(
  index: GameplayTagIndex,
  records: readonly { tagIds: readonly number[] }[],
) {
  const visible = new Set<number>();
  for (const id of new Set(records.flatMap((record) => record.tagIds)))
    for (const tag of index.ancestors(id)) if (index.isPublic(tag.id)) visible.add(tag.id);
  return visible;
}

export function createOmnidexTagFilter(
  index: GameplayTagIndex,
  records: readonly { id: number; tagIds: readonly number[] }[],
  icons?: ConceptImageIndex,
) {
  const visibleIds = visibleTagIds(index, records);
  const tags = index.tags.filter(({ id }) => visibleIds.has(id));
  const optionsById = new Map<number, FilterOption>();
  for (const tag of tags) {
    const ancestors = index.ancestors(tag.id).reverse();
    const path = ancestors
      .filter((node) => index.isPublic(node.id))
      .map((node) => node.displayName);
    const icon = icons && tagIcon(ancestors, icons);
    optionsById.set(tag.id, {
      value: String(tag.id),
      label: tag.displayName!,
      ...(icon && { icon }),
      chipLabel: path.join(" / "),
      localized: true,
      children: [],
    });
  }
  const roots: FilterOption[] = [];
  for (const tag of tags) {
    const option = optionsById.get(tag.id)!;
    const parent = index
      .ancestors(tag.id)
      .slice(1)
      .find(({ id }) => visibleIds.has(id));
    if (!parent) roots.push(option);
    else optionsById.get(parent.id)!.children!.push(option);
  }
  const visibleValues = new Set([...visibleIds].map(String));
  function disambiguate(options: FilterOption[]) {
    const labels = disambiguateTagLabels(options);
    for (const option of options) {
      const label = labels.get(option.value);
      if (label) {
        option.label = label;
        option.chipLabel = label;
      }
      if (option.children) disambiguate(option.children);
    }
  }
  disambiguate(roots);
  const ancestryByRecord = new Map(
    records.map((record) => [
      record.id,
      new Set(record.tagIds.flatMap((id) => index.ancestors(id).map((tag) => String(tag.id)))),
    ]),
  );
  return restoreOmnidexTagFilter({
    optionsById,
    visibleIds,
    roots,
    visibleValues,
    ancestryByRecord,
  });
}

type TagFilterData = {
  optionsById: ReadonlyMap<number, FilterOption>;
  visibleIds: ReadonlySet<number>;
  roots: readonly FilterOption[];
  visibleValues: ReadonlySet<string>;
  ancestryByRecord: ReadonlyMap<number, ReadonlySet<string>>;
};

export function restoreOmnidexTagFilter(data: TagFilterData) {
  const { optionsById, visibleIds, roots, visibleValues, ancestryByRecord } = data;
  return {
    data,
    visibleOption(id: number) {
      return visibleIds.has(id) ? optionsById.get(id) : undefined;
    },
    options() {
      return [...roots];
    },
    matches(recordId: number, selectedIds: readonly string[], mode: TagMatchMode): boolean {
      const accepted = selectedIds.filter((id) => visibleValues.has(id));
      if (accepted.length === 0) return true;
      const ancestry = ancestryByRecord.get(recordId);
      const matches = (id: string) => ancestry?.has(id) ?? false;
      return mode === "and" ? accepted.every(matches) : accepted.some(matches);
    },
    acceptSelection(selectedIds: readonly string[]): string[] {
      return selectedIds.filter((id) => visibleValues.has(id));
    },
  };
}

function tagIcon(path: readonly GameplayTag[], icons: ConceptImageIndex) {
  const [root, category] = path;
  if (!category) return;
  if (root?.internalName === "服装" && path.length === 2)
    return icons.dressUpParts.byName.get(dressUpPartName(category.internalName));
  if (root?.internalName !== "家具") return;
  if (path.length === 2) return icons.tabs.get(4)?.byName.get(category.internalName);
  return undefined;
}
