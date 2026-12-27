import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { guidePages } from "@/features/handbook/guide-pages";
import { HandbookPopover } from "@/features/handbook/handbook-popover";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { choiceFilterChips, ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import {
  filterVignettes,
  vignetteSearchDefaults,
  vignetteSearchSchema,
  type VignetteSearch,
} from "./search";
import { siteLabels, type VignetteSummary } from "./view";
import { vignetteColumns, vignetteListPresentation } from "./list-presentation";
import { VignetteCard } from "./vignette-card";

export function VignetteListPage({
  entries,
  search,
  onChange,
}: {
  entries: VignetteSummary[];
  search: VignetteSearch;
  onChange: (patch: Partial<VignetteSearch>, replace?: boolean) => void;
}) {
  const { rows: visible, counts } = filterVignettes(entries, search);
  const { toolbar, choice, options, grid } = vignetteListPresentation();
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => vignetteSearchDefaults,
    nameSort.options(),
    onChange,
  );
  const chips = choiceFilterChips({
    label: search.site ? siteLabels[search.site] : undefined,
    clear: () => onChange({ site: null }),
  });

  return (
    <ListPage layout={search.layout} title={toolbar.title}>
      <HandbookPopover header pages={[guidePages.site, guidePages.placingItems]} />
      <ListToolbar
        summary={{ total: visible.length, chips, onClear: clearFilters }}
        {...toolbar}
        layout={search.layout}
        onLayoutChange={(layout) => onChange({ layout })}
        query={search.q}
        sort={sort}
        onQueryChange={(q, replace) => onChange({ q }, replace)}
        filters={
          <ListChoiceFilter
            {...choice}
            options={options}
            counts={counts}
            value={search.site ?? ""}
            onChange={(value) =>
              onChange({ site: vignetteSearchSchema.shape.site.parse(value || null) })
            }
          />
        }
      />
      <ListResults
        layout={search.layout}
        resultKey={JSON.stringify(search)}
        sorting={sorting}
        rows={visible}
        columns={vignetteColumns()}
        getRowId={(entry) => String(entry.id)}
        label={m.vignette_table()}
        grid={grid}
        renderCard={(entry) => <VignetteCard entry={entry} />}
        empty={<ListEmpty title={m.nav_vignettes()} onClear={entries.length ? clear : undefined} />}
      />
    </ListPage>
  );
}
