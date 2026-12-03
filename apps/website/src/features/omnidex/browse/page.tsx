import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "../filter-chips";
import { FilterPanel } from "../filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listSortSelection, recordTableSorting } from "../sort";
import { commonListColumns } from "@/features/wiki-pages/list-page/table-columns";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { categoryNames, type CatalogIndex } from "../data/catalog";
import { ItemDisplayCard } from "../item-display-card";
import { catalogColumns, catalogListPresentation } from "./presentation";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { allRecords, filterGroups, queryCatalog } from "./query";
import { emptyQuery, sortOptions } from "./search";
import type { CatalogSearch, CatalogQuery } from "./search";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";

type SearchUpdate = CatalogSearch | ((previous: CatalogSearch) => CatalogSearch);

export function CatalogPage({
  data,
  search,
  onSearchChange,
}: {
  data: CatalogIndex;
  search: CatalogSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const selectedTags = data.tags.acceptSelection(search.items.tags);
  const columns = commonListColumns(allRecords(data), catalogColumns());
  const sort = listSortSelection(search.items.sort, sortOptions, columns);
  const query = { ...search.items, tags: selectedTags, sort: sort.value };
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const { grid, toolbar, virtualCardSize } = catalogListPresentation;
  const { title } = toolbar;
  const result = queryCatalog(data, query);
  const groups = filterGroups(data, query.tags);
  const resultKey = JSON.stringify([layout, query]);
  const update = (patch: Partial<CatalogQuery>, replace = false) =>
    void onSearchChange(
      (previous) => ({ ...previous, items: { ...previous.items, ...patch } }),
      replace,
    );
  const clear = () => void onSearchChange((previous) => ({ ...previous, items: emptyQuery() }));
  const chips = listFilterChips(groups, query, (key, values) => update({ [key]: values }), {
    value: query.q,
    clear: () => update({ q: "" }),
  });
  return (
    <ListPage title={title}>
      <ListToolbar
        {...toolbar}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={{ ...sort, onChange: (sort) => update({ sort }) }}
        {...layoutState}
        filters={
          <FilterPanel
            title={`筛选${title}`}
            groups={groups}
            query={query}
            total={result.total}
            onFilter={(key, values) => update({ [key]: values })}
            onClear={clear}
            renderGroupControls={(group) =>
              group.key === "tags" ? (
                <ToggleGroup
                  aria-label="标签匹配方式"
                  value={[query.tagMode]}
                  onValueChange={([mode]) => {
                    if (mode === "and" || mode === "or") update({ tagMode: mode });
                  }}
                >
                  <ToggleGroupItem value="and">满足全部（AND）</ToggleGroupItem>
                  <ToggleGroupItem value="or">满足任一（OR）</ToggleGroupItem>
                </ToggleGroup>
              ) : null
            }
          />
        }
      />
      <ListResultsSummary total={result.total} unit="条记录" chips={chips} onClear={clear} />
      <ListResults
        layout={layout}
        resultKey={resultKey}
        rows={result.rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={`${title}表格`}
        sorting={recordTableSorting(query.sort, (value) => update({ sort: value }), sort.options)}
        grid={grid}
        virtualCardSize={virtualCardSize}
        renderCard={(record) => (
          <ItemDisplayCard item={record} subtitle={categoryNames[record.category]} />
        )}
        empty={<ListEmpty title={"物品"} onClear={data.rows.length ? clear : undefined} />}
      />
    </ListPage>
  );
}
