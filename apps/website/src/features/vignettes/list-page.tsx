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
  const visible = filterVignettes(entries, search);
  const origin = { search, index: historyIndex };
  const { toolbar, choice, options, grid } = vignetteListPresentation;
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
            value={search.site ?? ""}
            onChange={(value) =>
              onChange({ site: vignetteSearchSchema.shape.site.parse(value || null) })
            }
          />
        }
      />
      <ListResultsSummary total={visible.length} unit="处小栖地" chips={chips} onClear={clear} />
      <ListResults
        layout={layoutState.layout}
        resultKey={JSON.stringify([search.site, search.q])}
        rows={visible}
        columns={commonListColumns(entries, vignetteColumns(origin))}
        getRowId={(entry) => String(entry.id)}
        label="小栖地表格"
        grid={grid}
        renderCard={(entry) => <VignetteCard entry={entry} origin={origin} />}
        empty={<ListEmpty title="小栖地" onClear={entries.length ? clear : undefined} />}
      />
    </ListPage>
  );
}
import { commonListColumns } from "@/features/wiki-pages/list-page/table-columns";
