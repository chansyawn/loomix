import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "@/features/omnidex/filter-chips";
import { FilterPanel } from "@/features/omnidex/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/omnidex/sort";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { ClothingData } from "./data";
import { ClothingOutfitCard } from "./clothing-card";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { queryClothing } from "./query";
import { emptyQuery, sortOptions, updateViewQuery } from "./search";
import type { ClothingSearch, ViewQuery } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { clothingTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";
import { cardSubtitle, displayValues } from "@/features/omnidex/display-values";

type SearchUpdate = ClothingSearch | ((previous: ClothingSearch) => ClothingSearch);

export function ClothingPage({
  data,
  search,
  onSearchChange,
}: {
  data: ClothingData & { viewCounts?: Record<ClothingSearch["view"], number> };
  search: ClothingSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const query = search[search.view];
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const presentation = listPresentation(search.view);
  const result = queryClothing(data, search.view, query);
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
  const columns = clothingTableColumns(search.view, data.outfits);
  return (
    <ListPage
      layout={layout}
      title={title()}
      tabs={tabs().map((tab) => ({
        ...tab,
        count: data.viewCounts?.[tab.value] ?? data[tab.value].length,
      }))}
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
          "componentIds" in row ? (
            <ClothingOutfitCard outfit={row} />
          ) : (
            <ItemDisplayCard
              item={row}
              subtitle={
                "acquisitionHints" in row
                  ? displayValues(row.acquisitionHints)
                  : "slotName" in row
                    ? row.slotName
                    : "classificationTags" in row
                      ? cardSubtitle(
                          row.classificationTags.at(-1)?.label,
                          "styles" in row ? displayValues(row.styles) : null,
                        )
                      : null
              }
            />
          )
        }
        empty={<ListEmpty title={title()} onClear={data[search.view].length ? clear : undefined} />}
      />
    </ListPage>
  );
}
