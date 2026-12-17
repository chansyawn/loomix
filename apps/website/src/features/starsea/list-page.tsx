import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { useLayoutControls } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterIslets } from "./query";
import { starseaSearchDefaults, type StarseaSearch } from "./search";
import type { StarseaList } from "./view";
import {
  isletColumns,
  IsletCard,
  StarseaLayoutToggle,
  starseaListPresentation,
} from "./list-presentation";
import { RegionOverview } from "./region-overview";
import { useState } from "react";
import { MapResults } from "./map-results";
import { starseaLayout } from "./preferences";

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
  const { layout, onLayoutChange } = useLayoutControls(starseaLayout, search.layout, onChange);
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
  const [fullscreenRegion, setFullscreenRegion] = useState<number | null>(null);
  const empty = (
    <ListEmpty title={m.search_islet()} onClear={data.islets.length ? clear : undefined} />
  );
  const changeRegion = (id: number | null) => {
    const target = data.regions.find((entry) => entry.id === id);
    const canStayOpen =
      fullscreenRegion === region?.id &&
      target?.map &&
      filterIslets(data.islets, { ...search, region: id }).rows.some((row) => row.exploration);
    setFullscreenRegion(canStayOpen ? id : null);
    onChange({ region: id, layout: layout === "map" ? "map" : search.layout });
  };

  return (
    <ListPage
      layout={layout === "map" ? "grid" : layout}
      title={toolbar.title}
      tabs={tabs}
      view={String(search.region ?? "all")}
      onViewChange={(value) => changeRegion(value === "all" ? null : Number(value))}
    >
      <RegionOverview
        data={data}
        region={region}
        onRegionChange={changeRegion}
        compact={layout === "table"}
      />
      <ListToolbar
        {...toolbar}
        layoutToggle={<StarseaLayoutToggle layout={layout} onLayoutChange={onLayoutChange} />}
        query={search.q}
        sort={layout === "map" ? undefined : sort}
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
      {layout === "map" ? (
        rows.length ? (
          <MapResults
            data={data}
            region={region}
            rows={rows}
            counts={counts}
            onRegionChange={changeRegion}
            fullscreen={fullscreenRegion === region?.id}
            onFullscreenChange={(open) => setFullscreenRegion(open ? search.region : null)}
          />
        ) : (
          empty
        )
      ) : (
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
          empty={empty}
        />
      )}
    </ListPage>
  );
}
