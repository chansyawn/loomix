import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { ResourceImage } from "@/features/resources/resource-image";
import type { Season } from "@/features/seasons/data";
import { seasonLocation } from "@/features/seasons/search";
import { AnchorContent } from "@/features/wiki-pages/anchor-content";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { omnidexTabs } from "../browse/presentation";
import { emptyQuery, omnidexTabSearch, type OmnidexSearch } from "../browse/search";
import { listFilterChips } from "../filters/filter-chips";
import { FilterPanel } from "../filters/filter-panel";
import { omnidexTabLabels } from "../list-navigation";
import { Completions } from "./completions";
import type { CollectionRewards } from "./data";
import { rewardSearchLabel } from "./labels";
import { Milestones } from "./milestones";
import { queryRewards, type QuantityGroup } from "./query";

function QuantityRewards({ sections }: { sections: QuantityGroup[] }) {
  return (
    <div className={sections.length > 1 ? "gap-8 @3xl/page:columns-2" : undefined}>
      {sections.map(({ value, label, season, tiers }) => (
        <section key={value} className="break-inside-avoid pb-5">
          <h2 className="mb-1 type-section wrap-anywhere">
            {season ? (
              <Link
                {...seasonLocation(season.id, "rewards")}
                className="group flex w-fit items-center gap-2 rounded-sm focus-visible:control-focus"
              >
                <ResourceImage
                  image={season.image}
                  alt=""
                  variant="thumbnail"
                  className="size-6 shrink-0 artwork-lift"
                />
                <span className="journal-marker link-label">{label}</span>
              </Link>
            ) : (
              <span className="journal-marker">{label}</span>
            )}
          </h2>
          <Milestones tiers={tiers} seasonName={season?.name} seasonId={season?.id} />
        </section>
      ))}
    </div>
  );
}

export function RewardPage({
  data,
  seasons,
  search,
  onSearchChange,
}: {
  data: CollectionRewards;
  seasons?: Season[];
  search: OmnidexSearch;
  onSearchChange: ListSearchChange<OmnidexSearch>;
}) {
  const { query, groups, collections, sections, total, hasEntries } = queryRewards(
    data,
    search,
    seasons,
  );
  const update = (patch: Partial<OmnidexSearch>, replace = false) =>
    void onSearchChange({ ...query, ...patch }, replace);
  const changeFilter = (key: (typeof groups)[number]["key"], values: string[]) =>
    update({ [key]: values });
  const chips = listFilterChips(groups, query, changeFilter);
  const reset = (q: string) => update({ ...emptyQuery(), view: "rewards", scope: query.scope, q });
  const clear = () => reset(query.q);
  const label = omnidexTabLabels[query.scope]();
  const keyword = rewardSearchLabel(query.scope);
  const formatTotal =
    query.scope === "collections" ? m.completion_reward_total : m.quantity_reward_total;
  return (
    <ListPage
      title={m.nav_omnidex()}
      tabs={omnidexTabs()}
      layout="grid"
      view={query.scope}
      onViewChange={(tab) => void onSearchChange(omnidexTabSearch(tab, query))}
    >
      <ListToolbar
        title={label}
        searchLabel={keyword}
        searchPlaceholder={keyword}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        summary={{ total, formatTotal, chips, onClear: clear }}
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
          <ListEmpty title={label} onClear={hasEntries ? () => reset("") : undefined} />
        ) : query.scope === "collections" ? (
          <Completions collections={collections} />
        ) : (
          <QuantityRewards sections={sections} />
        )}
      </AnchorContent>
    </ListPage>
  );
}
