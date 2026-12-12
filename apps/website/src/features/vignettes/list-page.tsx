import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { choiceFilterChips, ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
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
  historyIndex,
  onChange,
}: {
  entries: VignetteSummary[];
  search: VignetteSearch;
  historyIndex: number;
  onChange: (patch: Partial<VignetteSearch>, replace?: boolean) => void;
}) {
  const { rows: visible, counts } = filterVignettes(entries, search);
  const origin = { search, index: historyIndex };
  const { toolbar, choice, options, grid } = vignetteListPresentation();
  const layoutState = useListLayout(search.layout, (layout) => onChange({ layout }));
  const clear = () => onChange(vignetteSearchDefaults);
  const chips = choiceFilterChips(
    { value: search.q, clear: () => onChange({ q: "" }) },
    {
      label: search.site ? siteLabels[search.site] : undefined,
      clear: () => onChange({ site: null }),
    },
  );

  return (
    <ListPage title={toolbar.title}>
      <ListToolbar
        {...toolbar}
        {...layoutState}
        query={search.q}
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
      <ListResultsSummary
        total={visible.length}
        unit={m.label_unit_vignettes()}
        chips={chips}
        onClear={clear}
      />
      <ListResults
        layout={layoutState.layout}
        resultKey={JSON.stringify([search.site, search.q])}
        rows={visible}
        columns={vignetteColumns(origin)}
        getRowId={(entry) => String(entry.id)}
        label={m.vignette_table()}
        grid={grid}
        renderCard={(entry) => <VignetteCard entry={entry} origin={origin} />}
        empty={<ListEmpty title={m.nav_vignettes()} onClear={entries.length ? clear : undefined} />}
      />
    </ListPage>
  );
}
