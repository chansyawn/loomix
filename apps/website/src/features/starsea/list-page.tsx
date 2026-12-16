import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { choiceDisabled, ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/ui/components/select";
import { isletCategory } from "./category";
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
  const { rows: visible, counts, categories, scopes } = filterIslets(data.islets, search);
  const { toolbar, choice, grid } = starseaListPresentation();
  const layoutState = useListLayout();
  const options = data.regions.map((region) => ({ value: String(region.id), label: region.name }));
  const activeValue = search.region === null ? "" : String(search.region);
  const categoryValue = String(search.category ?? "");
  const categoryOptions = [
    { value: "", label: m.all_categories() },
    ...Array.from(
      new Map(data.islets.map((islet) => [islet.category, isletCategory(islet)])),
      ([id, label]) => ({ value: String(id), label }),
    ),
  ];
  const scopeOptions = [
    { value: "exploration", label: m.islet_exploration() },
    { value: "encounter", label: m.islet_encounter_only() },
  ] as const;
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => starseaSearchDefaults,
    nameSort.options(),
    onChange,
  );
  const chips = [
    ...options
      .filter((option) => option.value === activeValue)
      .map(({ label }) => ({ key: "region", label, remove: () => onChange({ region: null }) })),
    ...categoryOptions
      .filter((option) => categoryValue && option.value === categoryValue)
      .map(({ label }) => ({ key: "category", label, remove: () => onChange({ category: null }) })),
    ...scopeOptions
      .filter((option) => option.value === search.scope)
      .map(({ label }) => ({ key: "scope", label, remove: () => onChange({ scope: "" }) })),
  ];

  return (
    <ListPage layout={layoutState.layout} title={toolbar.title}>
      <ListToolbar
        {...toolbar}
        {...layoutState}
        query={search.q}
        sort={sort}
        onQueryChange={(q, replace) => onChange({ q }, replace)}
        filters={
          <>
            <Select
              items={categoryOptions}
              value={categoryValue}
              onValueChange={(value) => {
                if (value !== null) onChange({ category: value ? Number(value) : null });
              }}
            >
              <SelectTrigger aria-label={m.type()}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {categoryOptions.map(({ value, label }) => (
                    <SelectItem
                      key={value}
                      value={value}
                      disabled={choiceDisabled(categories, categoryValue, value)}
                    >
                      {label}
                      <FilterCount count={categories.get(value) ?? 0} />
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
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
            <ListChoiceFilter
              {...choice}
              options={options}
              counts={counts}
              value={activeValue}
              onChange={(value) => onChange({ region: value ? Number(value) : null })}
            />
          </>
        }
      />
      <ListResultsSummary total={visible.length} chips={chips} onClear={clearFilters} />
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
