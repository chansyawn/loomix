import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { navigationTitle } from "@/features/site-shell/navigation";
import type { SearchRecord } from "@loomix/schema/website-resources";
import { createNameMatcher, normalizeSearchText } from "@/features/name-search/matcher";
import { toolsNavigation } from "../tools/navigation";
import { catalogCategory, categoryNames } from "../omnidex/category";
import { collectionLabels } from "../omnidex/collection-labels";
import { catalogCardChapters } from "../omnidex/entry-location";

export const scopes = ["all", "catalog", "neighbors", "starsea", "vignettes", "tools"] as const;
export const scopeLabels = {
  all: m.scope_all,
  catalog: m.nav_omnidex,
  neighbors: m.nav_neighbors,
  starsea: m.nav_starsea,
  vignettes: m.nav_vignettes,
  tools: m.scope_tools,
};
const translatedCategory = {
  furniture: m.nav_furniture,
  dressUp: m.nav_dress_up,
  neighborOutfit: m.search_outfit,
  creatures: m.nav_creatures,
  plants: m.nav_plants,
  dishes: m.nav_dishes,
  miscellaneous: m.nav_miscellaneous,
};
export type Scope = (typeof scopes)[number];
export type SearchTarget =
  | SearchRecord
  | { kind: "tool"; id: (typeof toolsNavigation.items)[number]["to"]; name: string };
const kinds = {
  neighbor: ["neighbors", "友邻", m.nav_neighbors],
  region: ["starsea", "区域", m.search_region],
  islet: ["starsea", "星屿", m.search_islet],
  vignette: ["vignettes", "小栖地", m.nav_vignettes],
  tool: ["tools", "工具", m.scope_tools],
  flowerSeries: ["tools", "花卉杂交", m.nav_flowers],
} as const;
const exampleLabels = [
  ...Object.values(categoryNames),
  ...Object.values(collectionLabels).map(({ name }) => name),
  ...Object.values(catalogCardChapters).map(({ title }) => title),
  ...Object.values(kinds).map(([, label]) => label),
];
function classification(target: SearchTarget) {
  if (target.kind === "item") {
    const category = catalogCategory({ kind: target.itemKind });
    return [
      "catalog",
      categoryNames[category],
      translatedCategory[category],
      m.search_item(),
    ] as const;
  }
  if (target.kind === "collection")
    return [
      "catalog",
      collectionLabels[target.memberKind].name,
      () =>
        getLocale() === "zh-Hans" ? collectionLabels[target.memberKind].name : m.search_series(),
      m.search_series(),
    ] as const;
  if (target.kind === "card")
    return [
      "catalog",
      catalogCardChapters[target.cardKind].title,
      () =>
        getLocale() === "zh-Hans" ? catalogCardChapters[target.cardKind].title : m.search_item(),
    ] as const;
  return kinds[target.kind];
}

export function prepareSearch(records: SearchRecord[]) {
  const collator = new Intl.Collator(getLocale(), { numeric: true });
  const tools: SearchTarget[] = toolsNavigation.items.map(({ to, title }) => ({
    kind: "tool",
    id: to,
    name: navigationTitle(to, title),
  }));
  const rows = [...records, ...tools].map((target) => {
    const [scope, group, getLabel, ...generalTerms] = classification(target);
    const label = getLabel();
    const name = normalizeSearchText(target.name);
    return {
      target,
      scope,
      label,
      group,
      name,
      key: `${target.kind}/${target.id}`,
      aliases: ("aliases" in target ? (target.aliases ?? []) : []).map(normalizeSearchText),
      keywords: [
        label,
        ...generalTerms,
        ...("keywords" in target ? (target.keywords ?? []) : []),
      ].map(normalizeSearchText),
    };
  });
  return rows.sort(
    (left, right) =>
      collator.compare(left.name, right.name) || collator.compare(left.key, right.key),
  );
}
export type SearchRows = ReturnType<typeof prepareSearch>;

export function findResults(rows: SearchRows, keyword: string, scope: Scope) {
  const term = normalizeSearchText(keyword.trim());
  const candidates = scope === "all" ? rows : rows.filter((row) => row.scope === scope);
  if (!term) {
    if (scope !== "all") return candidates;
    return exampleLabels.flatMap((label) => candidates.find((row) => row.group === label) ?? []);
  }
  const matches = createNameMatcher(term);
  const buckets: SearchRows[] = Array.from({ length: 7 }, () => []);
  for (const row of candidates) {
    let rank: number;
    if (row.name === term) rank = 0;
    else if (row.aliases.includes(term)) rank = 1;
    else if (row.name.startsWith(term)) rank = 2;
    else if (row.name.includes(term)) rank = 3;
    else if (row.aliases.some((alias) => alias.includes(term))) rank = 4;
    else if (matches(row.name) || row.aliases.some(matches)) rank = 5;
    else if (row.keywords.some(matches)) rank = 6;
    else continue;
    buckets[rank]!.push(row);
  }
  return buckets.flat();
}
