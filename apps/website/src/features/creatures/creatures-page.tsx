import { cardSubtitle, displayValues } from "../omnidex/display-values";
import { creatureSizeLabel } from "./size";
import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "@/features/omnidex/filter-chips";
import { FilterPanel } from "@/features/omnidex/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/omnidex/sort";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { CreaturesData } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { CreatureSeriesCard } from "./creatures-card";
import { queryCreatures } from "./query";
import { emptyQuery, sortOptions, updateViewQuery } from "./search";
import type { CreaturesSearch, ViewQuery } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { creaturesTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";

type SearchUpdate = CreaturesSearch | ((previous: CreaturesSearch) => CreaturesSearch);

export function CreaturesPage({
  data,
  search,
  onSearchChange,
}: {
  data: CreaturesData;
  search: CreaturesSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const query = search[search.view];
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const presentation = listPresentation(search.view);
  const result = queryCreatures(data, search.view, query);
  const { groups } = result;
  const resultKey = JSON.stringify([search.view, layout, query]);
  const update = (patch: Partial<ViewQuery>, replace = false) =>
    void onSearchChange((previous) => updateViewQuery(previous, patch), replace);
  const { sort, sorting, clear, clearFilters } = listControls(
    query,
    emptyQuery,
    sortOptions(search.view),
    update,
  );
  const chips = listFilterChips(groups, query, (key, values) => update({ [key]: values }), {
    value: query.q,
    clear: () => update({ q: "" }),
  });
  const columns = creaturesTableColumns(search.view, data.series);
  return (
    <ListPage
      layout={layout}
      title={title()}
      tabs={tabs().map((tab) => ({ ...tab, count: data[tab.value].length }))}
      view={search.view}
      onViewChange={(view) => void onSearchChange((previous) => ({ ...previous, view }))}
    >
      <ListToolbar
        title={title()}
        searchLabel={presentation.searchLabel}
        placeholder={presentation.placeholder}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={sort}
        {...layoutState}
        filters={
          <FilterPanel
            title={m.filter_title({ title: title() })}
            groups={groups}
            query={query}
            total={result.total}
            onFilter={(key, values) => update({ [key]: values })}
            onClear={clearFilters}
          />
        }
      />
      <ListResultsSummary
        total={result.total}
        unit={presentation.unit}
        chips={chips}
        onClear={clear}
      />
      <ListResults
        layout={layout}
        resultKey={resultKey}
        rows={result.rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={m.table_title({ title: title() })}
        sorting={sorting}
        grid={presentation.grid}
        virtualCardSize={presentation.virtualCardSize}
        renderCard={(row) =>
          "classificationTags" in row ? (
            <ItemDisplayCard
              item={row}
              subtitle={cardSubtitle(
                query.sort.includes("Size-") ? creatureSizeLabel(row.size) : null,
                displayValues(row.habitat),
                displayValues(row.activeTimes),
              )}
            />
          ) : (
            <CreatureSeriesCard series={row} items={data.items} />
          )
        }
        empty={
          <ListEmpty
            title={search.view === "items" ? title() : m.creature_series()}
            onClear={data[search.view].length ? clear : undefined}
          />
        }
      />
    </ListPage>
  );
}
