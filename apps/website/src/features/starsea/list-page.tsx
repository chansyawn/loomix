import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { choiceFilterChips, ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterIslets } from "./query";
import { starseaSearchDefaults, type StarseaSearch } from "./search";
import type { StarseaList } from "./view";
import { isletColumns, IsletCard, starseaListPresentation } from "./list-presentation";

export function StarseaListPage({
  data,
  search,
  onChange,
}: {
  data: StarseaList;
  search: StarseaSearch;
  onChange: (patch: Partial<StarseaSearch>, replace?: boolean) => void;
}) {
  const { rows: visible, counts } = filterIslets(data.islets, search);
  const { toolbar, choice, grid } = starseaListPresentation();
  const layoutState = useListLayout();
  const options = data.regions.map((region) => ({ value: String(region.id), label: region.name }));
  const activeValue = search.region === null ? "" : String(search.region);
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => starseaSearchDefaults,
    nameSort.options(),
    onChange,
  );
  const chips = choiceFilterChips({
    label: options.find((option) => option.value === activeValue)?.label,
    clear: () => onChange({ region: null }),
  });

  return (
    <ListPage layout={layoutState.layout} title={toolbar.title}>
      <ListToolbar
        {...toolbar}
        {...layoutState}
        query={search.q}
        sort={sort}
        onQueryChange={(q, replace) => onChange({ q }, replace)}
        filters={
          <ListChoiceFilter
            {...choice}
            options={options}
            counts={counts}
            value={activeValue}
            onChange={(value) => onChange({ region: value ? Number(value) : null })}
          />
        }
      />
      <ListResultsSummary
        total={visible.length}
        unit={m.label_unit_islets()}
        chips={chips}
        onClear={clearFilters}
      />
      <ListResults
        layout={layoutState.layout}
        resultKey={JSON.stringify(search)}
        sorting={sorting}
        rows={visible}
        columns={isletColumns()}
        getRowId={(row) => String(row.id)}
        label={m.islet_table()}
        grid={grid}
        renderCard={(islet) => <IsletCard islet={islet} />}
        empty={
          <ListEmpty title={m.search_islet()} onClear={data.islets.length ? clear : undefined} />
        }
      />
    </ListPage>
  );
}
