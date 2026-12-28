import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import type { SearchRecord } from "@loomix/schema/website-resources";
import { prepareNameQuery, createSearchNormalizer } from "@/features/name-search/matcher";
import { activitySearchTerms } from "@/features/handbook/activities/model";
import { activityIds, type Activity } from "@/features/handbook/location";
import { shopsItem } from "@/features/shops/navigation";
import { flowersItem, toolsNavigation } from "@/features/site-shell/tools-navigation";
import { omnidexCategory, categoryNames } from "@/features/omnidex/category";
import { collectionLabels } from "@/features/omnidex/collection-labels";
import { omnidexCardChapters } from "@/features/omnidex/entry-location";
import type { GuidePageTarget } from "./guide-targets";
import type { SeasonTarget } from "./season-targets";

export const scopes = [
  "all",
  "omnidex",
  "neighbors",
  "seasons",
  "starsea",
  "vignettes",
  "handbook",
  "tools",
] as const;
export const scopeLabels = {
  all: m.scope_all,
  omnidex: m.nav_omnidex,
  neighbors: m.nav_neighbors,
  seasons: m.nav_seasons,
  starsea: m.nav_starsea,
  vignettes: m.nav_vignettes,
  handbook: m.nav_handbook,
  tools: m.scope_tools,
};
export type Scope = (typeof scopes)[number];
export type SearchTarget =
  | SearchRecord
  | SeasonTarget
  | GuidePageTarget
  | { kind: "shops"; id: typeof shopsItem.to; name: string }
  | { kind: "starseaMap"; id: "/starsea"; name: string; aliases: string[] }
  | {
      kind: "handbook";
      id: "activities" | "guide" | Activity;
      name: string;
      aliases?: string[];
      keywords?: string[];
    }
  | { kind: "tool"; id: (typeof toolsNavigation.items)[number]["to"]; name: string };
const kinds = {
  road: ["omnidex", m.construction_roads],
  decalGroup: ["omnidex", m.decal_groups],
  decal: ["omnidex", m.construction_decals],
  blueprint: ["omnidex", m.neighbor_house_blueprint],
  neighbor: ["neighbors", m.nav_neighbors],
  themeSeason: ["seasons", m.nav_seasons],
  starseaMap: ["starsea", m.nav_starsea],
  region: ["starsea", m.search_region],
  islet: ["starsea", m.search_islet],
  vignette: ["vignettes", m.nav_vignettes],
  handbook: ["handbook", m.nav_handbook],
  guidePage: ["handbook", m.game_guide],
  shops: ["all", m.home_explore],
  tool: ["tools", m.scope_tools],
  flowerSeries: ["tools", m.nav_flowers],
} as const;
const examples = [
  "neighbor/11",
  "item/30161",
  "item/41001",
  "islet/10",
  "vignette/1002",
  `tool/${flowersItem.to}`,
];
function classification(target: SearchTarget) {
  if (target.kind === "seasonSection") return ["seasons", target.label, m.nav_seasons()] as const;
  if (target.kind === "item") {
    const category = omnidexCategory({ kind: target.itemKind });
    return ["omnidex", categoryNames[category], m.search_item()] as const;
  }
  if (target.kind === "collection")
    return ["omnidex", collectionLabels[target.memberKind].name, m.search_series()] as const;
  if (target.kind === "card")
    return ["omnidex", omnidexCardChapters[target.cardKind].title, m.search_item()] as const;
  const [scope, label] = kinds[target.kind];
  return [scope, label()] as const;
}

export function prepareTargets(targets: SearchTarget[]) {
  const normalizeSearchText = createSearchNormalizer();
  return targets.map((target) => {
    const [scope, label, ...generalTerms] = classification(target);
    const name = normalizeSearchText(target.name);
    return {
      target,
      scope,
      label,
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
}

export function prepareSearch(records: SearchRecord[]) {
  const collator = new Intl.Collator(getLocale(), { numeric: true });
  const pages: SearchTarget[] = [
    { kind: "starseaMap", id: "/starsea", name: m.starsea_map(), aliases: [m.nav_starsea()] },
    {
      kind: "handbook",
      id: "activities",
      name: m.handbook_activities(),
      aliases: [m.nav_handbook()],
    },
    { kind: "handbook", id: "guide", name: m.game_guide(), aliases: [m.nav_life_guide()] },
    { kind: "shops", id: shopsItem.to, name: shopsItem.title },
    ...activityIds.map((id): SearchTarget => {
      const { name, aliases, tool } = activitySearchTerms(id);
      return { kind: "handbook", id, name, aliases, keywords: tool ? [tool] : [] };
    }),
    ...toolsNavigation.items.map(({ to, title }): SearchTarget => ({
      kind: "tool",
      id: to,
      name: title,
    })),
  ];
  return prepareTargets([...records, ...pages]).sort(
    (left, right) =>
      collator.compare(left.name, right.name) || collator.compare(left.key, right.key),
  );
}
export type SearchRows = ReturnType<typeof prepareSearch>;

export function findResults(rows: SearchRows, keyword: string, scope: Scope) {
  const { term, matches } = prepareNameQuery(keyword);
  const candidates = scope === "all" ? rows : rows.filter((row) => row.scope === scope);
  if (!term) {
    if (scope !== "all") return candidates;
    return examples.flatMap((key) => candidates.find((row) => row.key === key) ?? []);
  }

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
  const results = buckets.flat();
  if (scope !== "all") return results;
  const direct = new Set(
    results.filter(({ target }) => target.kind !== "guidePage").map(({ name }) => name),
  );
  return results.filter(({ target, name }) => target.kind !== "guidePage" || !direct.has(name));
}
