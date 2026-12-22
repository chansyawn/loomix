import { layouts } from "@/features/wiki-pages/list-page/layout";
import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { listFilterChips } from "../filters/filter-chips";
import { FilterPanel } from "../filters/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/wiki-pages/list-page/sort";
import { useLayoutControls } from "@/features/wiki-pages/list-page/use-list-layout";
import { itemKindLabels } from "./kinds";
import type { OmnidexBrowse } from "./data";
import { ItemDisplayCard } from "../display/item-display-card";
import { omnidexColumns, omnidexListPresentation } from "./presentation";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { queryOmnidex } from "./query";
import { emptyQuery, sortOptions } from "./search";
import type { OmnidexSearch, OmnidexQuery } from "./search";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";

type SearchUpdate = OmnidexSearch | ((previous: OmnidexSearch) => OmnidexSearch);

export function OmnidexPage({
  data,
  search,
  onSearchChange,
}: {
  data: OmnidexBrowse;
  search: OmnidexSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const selectedTags = data.tags.acceptSelection(search.tags);
  const query =
    selectedTags.length === search.tags.length ? search : { ...search, tags: selectedTags };
  const update = (patch: Partial<OmnidexQuery>, replace = false) =>
    void onSearchChange((previous) => ({ ...previous, ...patch }), replace);
  const layoutState = useLayoutControls(layouts.omnidex, search.layout, update);
  const { layout } = layoutState;
  const { grid, toolbar, virtualCardSize } = omnidexListPresentation();
  const { title } = toolbar;
  const result = queryOmnidex(data, query);
  const { groups } = result;
  const resultKey = JSON.stringify([layout, query]);
  const { sort, sorting, clear, clearFilters } = listControls(
    query,
    emptyQuery,
    sortOptions(),
    update,
  );
  const chips = listFilterChips(groups, query, (key, values) => update({ [key]: values }));
  const columns = omnidexColumns();
  return (
    <ListPage layout={layout} title={title}>
      <ListToolbar
        summary={{ total: result.total, chips, onClear: clearFilters }}
        {...toolbar}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={sort}
        {...layoutState}
        filters={
          <FilterPanel
            title={m.filter_title({ title })}
            groups={groups}
            query={query}
            total={result.total}
            selectedCount={chips.length}
            onFilter={(key, values) => update({ [key]: values })}
            onClear={clearFilters}
            renderGroupControls={(group) =>
              group.key === "tags" ? (
                <ToggleGroup
                  aria-label={m.tag_match_mode()}
                  className="max-w-full flex-wrap"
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
      <div className="contents **:data-[slot=card-face]:scale-85 **:data-[slot=card-face]:rotate-15">
        <ListResults
          layout={layout}
          resultKey={resultKey}
          rows={result.rows}
          columns={columns}
          getRowId={(row) => String(row.id)}
          label={m.table_title({ title })}
          sorting={sorting}
          grid={grid}
          virtualCardSize={virtualCardSize}
          renderCard={(record) => (
            <ItemDisplayCard
              item={record}
              imageSize={
                record.kind === "roadUnlock" || record.kind === "utilityItem"
                  ? "compact"
                  : "default"
              }
              subtitle={itemKindLabels[record.kind]()}
            />
          )}
          empty={
            <ListEmpty title={m.search_item()} onClear={data.rows.length ? clear : undefined} />
          }
        />
      </div>
    </ListPage>
  );
}
