import { m } from "@/paraglide/messages.js";
import { localizedLabel } from "@/features/localization/display-label";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "../filter-chips";
import { FilterPanel } from "../filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { recordTableSorting } from "../sort";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { categoryNames } from "../data/catalog";
import type { CatalogBrowse } from "./data";
import { ItemDisplayCard } from "../item-display-card";
import { catalogColumns, catalogListPresentation } from "./presentation";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { filterGroups, queryCatalog } from "./query";
import { emptyQuery, sortOptions } from "./search";
import type { CatalogSearch, CatalogQuery } from "./search";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";

type SearchUpdate = CatalogSearch | ((previous: CatalogSearch) => CatalogSearch);

export function CatalogPage({
  data,
  search,
  onSearchChange,
}: {
  data: CatalogBrowse;
  search: CatalogSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const selectedTags = data.tags.acceptSelection(search.items.tags);
  const query =
    selectedTags.length === search.items.tags.length
      ? search.items
      : { ...search.items, tags: selectedTags };
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const { grid, toolbar, virtualCardSize } = catalogListPresentation();
  const { title } = toolbar;
  const result = queryCatalog(data, query);
  const groups = filterGroups(data);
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
  const columns = catalogColumns();
  return (
    <ListPage title={title}>
      <ListToolbar
        {...toolbar}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={{ value: query.sort, options: sortOptions(), onChange: (sort) => update({ sort }) }}
        {...layoutState}
        filters={
          <FilterPanel
            title={m.filter_title({ title })}
            groups={groups}
            query={query}
            total={result.total}
            onFilter={(key, values) => update({ [key]: values })}
            onClear={clear}
            renderGroupControls={(group) =>
              group.key === "tags" ? (
                <ToggleGroup
                  aria-label={m.tag_match_mode()}
                  value={[query.tagMode]}
                  onValueChange={([mode]) => {
                    if (mode === "and" || mode === "or") update({ tagMode: mode });
                  }}
                >
                  <ToggleGroupItem value="and">{m.match_all_tags()}</ToggleGroupItem>
                  <ToggleGroupItem value="or">{m.match_any_tag()}</ToggleGroupItem>
                </ToggleGroup>
              ) : null
            }
          />
        }
      />
      <ListResultsSummary
        total={result.total}
        unit={m.label_unit_records()}
        chips={chips}
        onClear={clear}
      />
      <ListResults
        layout={layout}
        resultKey={resultKey}
        rows={result.rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={`${title}表格`}
        sorting={recordTableSorting(query.sort, (sort) => update({ sort }))}
        grid={grid}
        virtualCardSize={virtualCardSize}
        renderCard={(record) => (
          <ItemDisplayCard
            item={record}
            subtitle={localizedLabel(categoryNames[record.category])}
          />
        )}
        empty={<ListEmpty title={m.search_item()} onClear={data.rows.length ? clear : undefined} />}
      />
    </ListPage>
  );
}
