import type { SearchRecord } from "@loomix/schema/website-resources";
import { createNameMatcher, normalizeSearchText } from "@/features/name-search/matcher";
import { toolsNavigation } from "../tools/navigation";
import { catalogCategory, categoryNames } from "../omnidex/category";
import { collectionLabels } from "../omnidex/collection-labels";
import { catalogCardChapters } from "../omnidex/entry-location";

export const scopes = ["全部", "万象收藏", "友邻", "星海", "小栖地", "工具"] as const;
export type Scope = (typeof scopes)[number];
export type SearchTarget =
  | SearchRecord
  | { kind: "tool"; id: (typeof toolsNavigation.items)[number]["to"]; name: string };
const kinds = {
  neighbor: ["友邻", "友邻"],
  region: ["星海", "区域"],
  islet: ["星海", "星屿"],
  vignette: ["小栖地", "小栖地"],
  tool: ["工具", "工具"],
  flowerSeries: ["工具", "花卉杂交"],
} as const;
const exampleLabels = [
  ...Object.values(categoryNames),
  ...Object.values(collectionLabels).map(({ name }) => name),
  ...Object.values(catalogCardChapters).map(({ title }) => title),
  ...Object.values(kinds).map(([, label]) => label),
];
function classification(target: SearchTarget) {
  if (target.kind === "item")
    return ["万象收藏", categoryNames[catalogCategory({ kind: target.itemKind })], "物品"] as const;
  if (target.kind === "collection")
    return ["万象收藏", collectionLabels[target.memberKind].name, "系列"] as const;
  if (target.kind === "card")
    return ["万象收藏", catalogCardChapters[target.cardKind].title] as const;
  return kinds[target.kind];
}
const collator = new Intl.Collator("zh-CN", { numeric: true });

export function prepareSearch(records: SearchRecord[]) {
  const tools: SearchTarget[] = toolsNavigation.items.map(({ to, title }) => ({
    kind: "tool",
    id: to,
    name: title,
  }));
  const rows = [...records, ...tools].map((target) => {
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
  return rows.sort(
    (left, right) =>
      collator.compare(left.name, right.name) || collator.compare(left.key, right.key),
  );
}
export type SearchRows = ReturnType<typeof prepareSearch>;

export function findResults(rows: SearchRows, keyword: string, scope: Scope) {
  const term = normalizeSearchText(keyword.trim());
  const candidates = scope === "全部" ? rows : rows.filter((row) => row.scope === scope);
  if (!term) {
    if (scope !== "全部") return candidates;
    return exampleLabels.flatMap((label) => candidates.find((row) => row.label === label) ?? []);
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
