import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import {
  choiceFilterChips,
  ListChoiceMenuGroup,
  ListChoiceToggle,
} from "@/features/wiki-pages/list-page/choice-filter";
import { listFilterChips } from "@/features/omnidex/filters/filter-chips";
import { SeasonFilterMenu } from "@/features/seasons/filter-menu";
import { guidePages } from "@/features/handbook/guide-pages";
import { GuideLinks } from "@/features/handbook/guide-links";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import type { NeighborsData } from "./data";
import { neighborColumns, neighborsListPresentation } from "./list-presentation";
import { NeighborCard } from "./neighbor-card";
import { queryNeighbors } from "./query";
import { neighborsSearchDefaults, type NeighborsSearch } from "./search";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
export function NeighborsPage({
  data,
  birthdays,
  search: input,
  onSearchChange,
}: {
  data: NeighborsData;
  birthdays: Partial<Record<number, string>>;
  search: NeighborsSearch;
  onSearchChange: ListSearchChange<NeighborsSearch>;
}) {
  const { rows: results, counts, galaxy, themeSeasons, groups } = queryNeighbors(data, input);
  const search = { ...input, themeSeasons, galaxy: galaxy ? input.galaxy : null };
  const update = (patch: Partial<NeighborsSearch>, replace = false) =>
    void onSearchChange({ ...search, ...patch }, replace);
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => neighborsSearchDefaults,
    nameSort.options(),
    update,
  );
  const { toolbar, grid, choice } = neighborsListPresentation();
  const chips = choiceFilterChips({
    label: galaxy?.label,
    clear: () => update({ galaxy: null }),
  });
  const galaxyFilter = {
    ...choice,
    options: data.galaxies,
    counts,
    value: galaxy?.value ?? "",
    onChange: (value: string) => update({ galaxy: value ? Number(value) : null }),
  };
  const [seasonGroup] = groups;
  chips.push(
    ...listFilterChips(groups, search, (_key, values) => update({ themeSeasons: values })),
  );
  return (
    <ListPage layout={search.layout} title={toolbar.title}>
      <GuideLinks
        header
        pages={[
          guidePages.neighborProfile,
          guidePages.encounters,
          guidePages.bond,
          guidePages.movingIn,
        ]}
      />
      <ListToolbar
        summary={{ total: results.length, chips, onClear: clearFilters }}
        {...toolbar}
        layout={search.layout}
        onLayoutChange={(layout) => update({ layout })}
        query={search.q}
        sort={sort}
        onQueryChange={(q, replace) => update({ q }, replace)}
        filters={
          <>
            <ListChoiceToggle {...galaxyFilter} inToolbar />
            <SeasonFilterMenu
              wideAt="5xl"
              group={seasonGroup}
              selected={themeSeasons}
              totalSelected={chips.length}
              onChange={(values) => update({ themeSeasons: values })}
            >
              <ListChoiceMenuGroup {...galaxyFilter} />
            </SeasonFilterMenu>
          </>
        }
      />
      <ListResults
        layout={search.layout}
        resultKey={JSON.stringify(search)}
        sorting={sorting}
        rows={results}
        columns={neighborColumns(birthdays)}
        getRowId={(neighbor) => String(neighbor.id)}
        label={m.neighbor_table()}
        grid={grid}
        renderCard={(neighbor) => (
          <NeighborCard neighbor={neighbor} birthday={birthdays[neighbor.id]} />
        )}
        empty={
          <ListEmpty
            title={m.nav_neighbors()}
            onClear={data.neighbors.length ? clear : undefined}
          />
        }
      />
    </ListPage>
  );
}
