import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { createNameMatcher } from "@/features/name-search/matcher";
import { EntryLink } from "@/features/entry-relations/links";
import { Rewards } from "@/features/entry-relations/reward-item";
import { ResourceImage } from "@/features/resources/resource-image";
import { distinctSeasons } from "@/features/seasons/filter";
import { SeasonTags } from "@/features/seasons/marks";
import { seasonLocation } from "@/features/seasons/search";
import { AnchorContent } from "@/features/wiki-pages/anchor-content";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { omnidexTabs } from "../browse/presentation";
import { emptyQuery, type OmnidexSearch } from "../browse/search";
import { collectionLabels } from "../collection-labels";
import { omnidexEntryLocation, itemLocation } from "../entry-location";
import { listFilterChips } from "../filters/filter-chips";
import { FilterPanel } from "../filters/filter-panel";
import type { CollectionRewards, RewardCollection } from "./data";
import { collectionAnchor, rewardCategoryLabels } from "./labels";
import { Milestones } from "./milestones";
import { queryRewards } from "./query";

function CompletionRow({
  collection,
  matches,
}: {
  collection: RewardCollection;
  matches?: ReturnType<typeof createNameMatcher>;
}) {
  const { members, memberKind, name, rewards } = collection;
  const matching = matches ? members.filter(matches) : [];
  const examples = matching.length ? matching : members.slice(0, 4);
  return (
    <li
      id={collectionAnchor(collection.id)}
      data-anchor-highlight=""
      tabIndex={-1}
      className="grid min-w-0 scroll-mt-4 items-center gap-x-5 gap-y-3 py-3 @2xl/page:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)]"
    >
      <div className="min-w-0">
        <EntryLink
          {...omnidexEntryLocation(collection)}
          className="inline-link type-title wrap-anywhere"
        >
          {name}
        </EntryLink>
        <div className="mt-1 flex flex-wrap items-center gap-2 type-caption text-muted-foreground">
          {collectionLabels[memberKind].name}
          <SeasonTags themeSeasons={collection.themeSeasons} />
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {examples.map((member) => (
          <EntryLink
            key={member.id}
            {...itemLocation(member)}
            title={member.name}
            aria-label={member.name}
            className="flex min-w-0 items-center gap-1 type-caption wrap-anywhere hover:text-link"
          >
            <ResourceImage
              image={member.image}
              alt=""
              variant="thumbnail"
              className="size-8 shrink-0 artwork-lift"
            />
            {!!matching.length && member.name}
          </EntryLink>
        ))}
        {!!members.length && (
          <EntryLink {...omnidexEntryLocation(collection)} className="inline-link type-caption">
            {m.entry_more({
              label: m.group_members({ group: collectionLabels[memberKind].group }),
              count: members.length,
            })}
          </EntryLink>
        )}
      </div>
      <Rewards entries={rewards} />
    </li>
  );
}

export function RewardPage({
  data,
  search,
  onSearchChange,
}: {
  data: CollectionRewards;
  search: OmnidexSearch;
  onSearchChange: ListSearchChange<OmnidexSearch>;
}) {
  const { query, groups, collections, categories, total } = queryRewards(data, search);
  const update = (patch: Partial<OmnidexSearch>, replace = false) =>
    void onSearchChange({ ...query, ...patch }, replace);
  const changeFilter = (key: (typeof groups)[number]["key"], values: string[]) =>
    update({ [key]: values });
  const chips = listFilterChips(groups, query, changeFilter);
  const reset = (q: string) => update({ ...emptyQuery(), view: "rewards", scope: query.scope, q });
  const clear = () => reset(query.q);
  const collectionView = query.scope === "collections";
  const label = collectionView ? m.completion_rewards() : m.category_rewards();
  const keyword = collectionView ? m.collection_reward_search() : m.category_reward_search();
  const matches = query.q.trim() ? createNameMatcher(query.q) : undefined;
  const seasons = distinctSeasons(data.collections);
  return (
    <ListPage
      title={m.nav_omnidex()}
      tabs={omnidexTabs()}
      layout="grid"
      view="rewards"
      onViewChange={(view) => void onSearchChange({ ...emptyQuery(), view })}
    >
      <div className="my-3 flex min-w-0 flex-wrap items-center gap-3">
        <ToggleGroup
          aria-label={m.collection_rewards()}
          value={[query.scope]}
          className="max-w-full flex-wrap"
          onValueChange={([scope]) => {
            if (scope === "collections" || scope === "categories")
              update({ ...emptyQuery(), view: "rewards", scope });
          }}
        >
          <ToggleGroupItem value="collections">{m.completion_rewards()}</ToggleGroupItem>
          <ToggleGroupItem value="categories">{m.category_rewards()}</ToggleGroupItem>
        </ToggleGroup>
        {seasons.map((season) => (
          <Link
            key={season.id}
            {...seasonLocation(season.id, "rewards")}
            className="inline-link type-name"
          >
            {season.name} · {m.omnidex_reward()}
          </Link>
        ))}
      </div>
      <ListToolbar
        title={label}
        searchLabel={keyword}
        searchPlaceholder={keyword}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        summary={{ total, chips, onClear: clear }}
        filters={
          <FilterPanel
            title={m.filter_title({ title: label })}
            groups={groups}
            query={query}
            total={total}
            selectedCount={chips.length}
            onFilter={changeFilter}
            onClear={clear}
          />
        }
      />
      <AnchorContent>
        {total === 0 ? (
          <ListEmpty
            title={label}
            onClear={data[query.scope].length ? () => reset("") : undefined}
          />
        ) : collectionView ? (
          <ul className="divide-y divide-border">
            {collections.map((collection) => (
              <CompletionRow key={collection.id} collection={collection} matches={matches} />
            ))}
          </ul>
        ) : (
          <div className="grid min-w-0 gap-5 @3xl/page:grid-cols-2">
            {Array.from(new Set(categories.map((row) => row.category)), (category) => (
              <section key={category} className="@container min-w-0 card-panel">
                <h2 className="mb-1 type-section">
                  <span className="journal-marker">{rewardCategoryLabels[category]()}</span>
                </h2>
                <Milestones tiers={categories.filter((row) => row.category === category)} />
              </section>
            ))}
          </div>
        )}
      </AnchorContent>
    </ListPage>
  );
}
