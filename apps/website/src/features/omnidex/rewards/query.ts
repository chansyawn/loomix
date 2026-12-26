import { m } from "@/paraglide/messages.js";
import type { RewardAmount } from "@/features/entry-relations/reward-data";
import { rewardTitleForms, rewardTitleLabel } from "@/features/entry-relations/reward-title";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { Season } from "@/features/seasons/data";
import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import type { OmnidexSearch } from "../browse/search";
import { collectionLabels } from "../collection-labels";
import { facetOptions } from "../data/tag-facets";
import { createFilterCounter } from "../filters/filter-counts";
import { resolveFilterQuery, type FilterGroup } from "../filters/filter-types";
import type { CategoryTier, CollectionRewards, RewardCollection } from "./data";
import { rewardCategoryLabels, seasonRewardLabel } from "./labels";

type FilterKey = "memberKinds" | "themeSeasons" | "categories" | "rewardIds";
export type CompletionResult = RewardCollection & { matchingMembers: RewardCollection["members"] };
export type QuantityGroup = {
  value: string;
  label: string;
  season?: Pick<Season, "id" | "name" | "image" | "limitedTitleIds">;
  tiers: (CategoryTier | Season["milestones"][number])[];
};

function quantityGroups(categories: CategoryTier[], seasons: Season[]) {
  const groups: QuantityGroup[] = Array.from(
    new Set(categories.map((row) => row.category)),
    (value) => ({
      value,
      label: rewardCategoryLabels[value](),
      tiers: categories.filter((row) => row.category === value),
    }),
  );
  for (const season of seasons) {
    if (!season.milestones.length) continue;
    groups.push({
      value: `season-${season.id}`,
      label: seasonRewardLabel(season.name),
      season,
      tiers: season.milestones,
    });
  }
  return groups;
}

export function queryRewards(
  data: CollectionRewards,
  search: OmnidexSearch,
  seasons: Season[] = [],
) {
  const collectionView = search.scope === "collections";
  const quantities = collectionView ? [] : quantityGroups(data.categories, seasons);
  const groups: FilterGroup<FilterKey>[] = collectionView
    ? [
        {
          key: "memberKinds",
          label: m.type(),
          options: Array.from(new Set(data.collections.map((row) => row.memberKind)), (value) => ({
            value,
            label: collectionLabels[value].name,
          })),
        },
        seasonFilter(data.collections),
      ]
    : [
        {
          key: "categories",
          label: m.category(),
          options: quantities.map(({ value, label }) => ({ value, label })),
        },
      ];
  const rows = collectionView ? data.collections : quantities.flatMap(({ tiers }) => tiers);
  groups.push({
    key: "rewardIds",
    label: m.reward_label(),
    options: facetOptions(
      rows.flatMap(({ rewards }) =>
        rewards.map(({ item }) => ({
          value: String(item.id),
          label: rewardTitleLabel(item.displayKind) ? rewardTitleForms(item.name) : item.name,
        })),
      ),
    ),
  });
  const query = resolveFilterQuery(groups, search);
  const counter = createFilterCounter<FilterKey>(query);
  const matches = createNameMatcher(query.q);
  const matchesReward = ({ item }: RewardAmount) => {
    const title = rewardTitleLabel(item.displayKind);
    return title ? matches(title) || matches(rewardTitleForms(item.name)) : matches(item);
  };
  const collections: CompletionResult[] = [];
  if (collectionView) {
    for (const row of data.collections) {
      const direct =
        matches(row) ||
        matches(collectionLabels[row.memberKind].name) ||
        row.themeSeasons?.some(matches) ||
        row.rewards.some(matchesReward);
      const matchingMembers = direct ? [] : row.members.filter(matches);
      if (!direct && !matchingMembers.length) continue;
      if (
        counter.matches({
          memberKinds: [row.memberKind],
          themeSeasons: seasonValues(row),
          rewardIds: row.rewards.map(({ item }) => String(item.id)),
        })
      )
        collections.push({ ...row, matchingMembers });
    }
  }

  const term = query.q.trim().normalize("NFKC");
  const threshold = /^\d+$/.test(term) ? Number(term) : undefined;
  const sections = quantities.flatMap((group) => {
    const nameMatch = matches(group.label);
    const tiers = group.tiers.filter((tier) => {
      const hit =
        threshold === undefined
          ? nameMatch || tier.rewards.some(matchesReward)
          : tier.threshold === threshold;
      return (
        hit &&
        counter.matches({
          categories: [group.value],
          rewardIds: tier.rewards.map(({ item }) => String(item.id)),
        })
      );
    });
    return tiers.length ? [{ ...group, tiers }] : [];
  });
  return {
    query,
    groups: counter.groups(groups),
    collections,
    sections,
    hasEntries: collectionView ? data.collections.length > 0 : quantities.length > 0,
    total: collections.length + sections.reduce((sum, group) => sum + group.tiers.length, 0),
  };
}
