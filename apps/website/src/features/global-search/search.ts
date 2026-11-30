import type { SearchRecord } from "@loomix/schema/website-resources";
import { createNameMatcher, normalizeSearchText } from "@/infrastructure/name-search";
import { topicsNavigation } from "../layout/navigation";

export const scopes = ["全部", "万象收藏", "友邻", "星海", "小栖地", "专题"] as const;
export type Scope = (typeof scopes)[number];
export type SearchTarget =
  | SearchRecord
  | { kind: "topic"; id: (typeof topicsNavigation.items)[number]["to"]; name: string };
const kinds = {
  item: ["万象收藏", "物品"],
  collection: ["万象收藏", "系列"],
  recipe: ["万象收藏", "烹饪配方"],
  neighbor: ["友邻", "友邻"],
  region: ["星海", "区域"],
  islet: ["星海", "星屿"],
  vignette: ["小栖地", "小栖地"],
  flowerSeries: ["专题", "花卉杂交"],
  topic: ["专题", "专题"],
} as const;
const collator = new Intl.Collator("zh-CN", { numeric: true });

export function prepareSearch(records: SearchRecord[]) {
  const topics: SearchTarget[] = topicsNavigation.items.map(({ to, title }) => ({
    kind: "topic",
    id: to,
    name: title,
  }));
  const counts = new Map<string, number>();
  const rows = [...records, ...topics].map((target) => {
    const [scope, type] = kinds[target.kind];
    const name = normalizeSearchText(target.name);
    const identity = `${type}/${name}`;
    counts.set(identity, (counts.get(identity) ?? 0) + 1);
    return {
      target,
      scope,
      type,
      identity,
      name,
      key: `${target.kind}/${target.id}`,
      aliases: ("aliases" in target ? (target.aliases ?? []) : []).map(normalizeSearchText),
      keywords: [type, ...("keywords" in target ? (target.keywords ?? []) : [])].map(
        normalizeSearchText,
      ),
    };
  });
  return rows
    .map((row) => ({
      ...row,
      label: counts.get(row.identity)! > 1 ? `${row.type} · ${row.target.id}` : row.type,
    }))
    .sort(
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
    const featured = (["item", "neighbor", "islet", "vignette"] as const).flatMap(
      (kind) => candidates.find((row) => row.target.kind === kind) ?? [],
    );
    return [...featured, ...candidates.filter((row) => row.target.kind === "topic")];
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
