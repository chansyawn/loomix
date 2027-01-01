import { hasCatalogItemDetail, searchAliases } from "@loomix/schema/website-resources";
import { loadPageView } from "@/features/resources/page-view";
import type { SeasonsData } from "@/features/seasons/data";
import type { OmnidexIndex } from "../data/omnidex";
import { distinguishTagOptions } from "../filters/tag-options";
import { itemKindLabels } from "./kinds";
import { tagFilterOptions } from "../filters/tag-labels";
import { restoreOmnidexTagFilter } from "../filters/tags";
import type { CollectionRewards } from "../rewards/data";
import type { OmnidexSearch } from "./search";
import type { FilterOption } from "../filters/filter-types";

export type OmnidexBrowseRow = ReturnType<typeof projectOmnidexBrowse>["rows"][number];
export type OmnidexBrowse = { rows: readonly OmnidexBrowseRow[]; tags: OmnidexIndex["tags"] };

export function projectOmnidexBrowse(
  { browseItems, indexes, tags, byId }: OmnidexIndex,
  houses: ReadonlyMap<number, number>,
) {
  const { roots, ancestryByRecord, visibleValues } = tags.data;
  const { base, tagsFor, cards } = indexes;
  return {
    rows: browseItems.map((item) => {
      const card = cards.byId.get(item.id);
      const houseNeighborId = houses.get(item.id);
      if (!card && houseNeighborId === undefined && !hasCatalogItemDetail(item))
        throw new Error(`物品缺少跳转目标：${item.id}`);
      return {
        ...base(item),
        ...(card && searchAliases(item.name, byId.get(card.targetId)?.name)),
        kind: item.kind,
        ...("areaLoad" in item && { areaLoad: item.areaLoad }),
        card,
        houseNeighborId,
        colors: tagsFor(item, "colors")?.map((tag) => tag.label) ?? [],
        materialTags: tagsFor(item, "materialTags")?.map((tag) => tag.label) ?? [],
        styles: tagsFor(item, "styles")?.map((tag) => tag.label) ?? [],
      };
    }),
    tags: {
      roots: distinguishTagOptions(tagFilterOptions(roots), (value) =>
        browseItems
          .filter(({ id }) => ancestryByRecord.get(id)?.has(value))
          .map(({ name, kind }) => ({ name, typeName: itemKindLabels[kind]() })),
      ),
      ancestryByRecord: new Map(
        [...ancestryByRecord].flatMap(([id, values]) => {
          const visible = new Set([...values].filter((value) => visibleValues.has(value)));
          return visible.size ? [[id, visible] as const] : [];
        }),
      ),
    },
  };
}

export function loadOmnidexView(view: OmnidexSearch["view"]) {
  return loadPageView<ReturnType<typeof projectOmnidexBrowse> | CollectionRewards>(
    view === "rewards" ? "omnidex/rewards" : "omnidex/index",
  );
}

export async function loadOmnidexPage({ view, scope }: Pick<OmnidexSearch, "view" | "scope">) {
  const [main, seasons] = await Promise.all([
    loadOmnidexView(view),
    view === "rewards" && scope === "categories"
      ? loadPageView<SeasonsData>("seasons/index")
      : undefined,
  ]);
  return { main, seasons };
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
