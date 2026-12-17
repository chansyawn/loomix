import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterIslets } from "./query";
import { starseaSearchDefaults, type StarseaSearch } from "./search";
import type { StarseaList } from "./view";
import { isletColumns, IsletCard, starseaListPresentation } from "./list-presentation";
import { RegionOverview } from "./region-overview";
import { useState } from "react";
import { ChevronDownIcon, MapIcon } from "lucide-react";
import { RegionMap } from "./region-map";

export function StarseaListPage({
  data,
  search,
  onChange,
}: {
  data: StarseaList;
  search: StarseaSearch;
  onChange: (patch: Partial<StarseaSearch>, replace?: boolean) => void;
}) {
  const { rows, counts, scopes } = filterIslets(data.islets, search);
  const { toolbar, grid } = starseaListPresentation();
  const { layout, onLayoutChange } = useListLayout("starsea", search.layout, onChange);
  const tabs = [
    { value: "all", label: m.all_starsea(), count: counts.get("") ?? 0 },
    ...data.regions.map(({ id, name }) => ({
      value: String(id),
      label: name,
      count: counts.get(String(id)) ?? 0,
    })),
  ];
  const scopeOptions = [
    { value: "exploration", label: m.islet_exploration() },
    { value: "encounter", label: m.islet_encounter() },
  ] as const;
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => ({ ...starseaSearchDefaults, region: search.region }),
    nameSort.options(),
    onChange,
  );
  const chips = scopeOptions
    .filter((option) => option.value === search.scope)
    .map(({ label }) => ({ key: "scope", label, remove: () => onChange({ scope: "" }) }));
  const showRegion = search.region === null;
  const region = data.regions.find(({ id }) => id === search.region);
  const [mapOpen, setMapOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [labels, setLabels] = useState(true);

  return (
    <ListPage
      layout={layout}
      title={toolbar.title}
      tabs={tabs}
      view={String(search.region ?? "all")}
      onViewChange={(value) => onChange({ region: value === "all" ? null : Number(value) })}
    >
      <RegionOverview data={data} region={region}>
        {region?.map && (
          <div className="mt-2 border-t border-white/20 pt-2">
            <button
              type="button"
              aria-expanded={mapOpen}
              className="flex cursor-pointer items-center gap-2 rounded-md text-sm font-medium focus-visible:outline-2"
              onClick={() => setMapOpen(!mapOpen)}
            >
              <MapIcon className="size-4" aria-hidden />
              {m.starsea_map()}
              <ChevronDownIcon className={mapOpen ? "size-4 rotate-180" : "size-4"} aria-hidden />
            </button>
            {mapOpen && (
              <RegionMap
                data={data}
                map={region.map}
                title={region.name}
                matches={search.q.trim() || search.scope ? new Set(rows.map(({ id }) => id)) : null}
                labels={labels}
                onLabelsChange={setLabels}
                fullscreen={fullscreen}
                onFullscreenChange={setFullscreen}
                onRegionChange={(region) => onChange({ region })}
              />
            )}
          </div>
        )}
      </RegionOverview>
      <ListToolbar
        {...toolbar}
        layout={layout}
        onLayoutChange={onLayoutChange}
        query={search.q}
        sort={sort}
        onQueryChange={(q, replace) => onChange({ q }, replace)}
        filters={
          <ListChoiceFilter
            label={m.search_islet()}
            allLabel={m.scope_all()}
            options={scopeOptions}
            counts={scopes}
            value={search.scope}
            onChange={(value) =>
              onChange({
                scope: scopeOptions.find((option) => option.value === value)?.value ?? "",
              })
            }
          />
        }
      />
      <ListResultsSummary total={rows.length} chips={chips} onClear={clearFilters} />
      <div
        className={mapOpen && region?.map && layout === "table" ? "min-w-0 shrink-0" : "contents"}
      >
        <ListResults
          layout={layout}
          resultKey={JSON.stringify(search)}
          sorting={sorting}
          rows={rows}
          columns={isletColumns(showRegion)}
          getRowId={(row) => String(row.id)}
          label={m.islet_table()}
          grid={grid}
          renderCard={(islet) => <IsletCard islet={islet} />}
          empty={
            <ListEmpty title={m.search_islet()} onClear={data.islets.length ? clear : undefined} />
          }
        />
      </div>
    </ListPage>
  );
}
