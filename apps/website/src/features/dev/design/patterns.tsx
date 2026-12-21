import { WifiOffIcon } from "lucide-react";
import { useState } from "react";
import { prepareNameSearch } from "@/features/name-search/matcher";
import { RarityMarker, rarityNames } from "@/features/omnidex/display/rarity";
import { listFilterChips } from "@/features/omnidex/filters/filter-chips";
import { FilterPanel } from "@/features/omnidex/filters/filter-panel";
import { PlantsCard } from "@/features/plants/card";
import type { PlantsTab } from "@/features/plants/data";
import { listPresentation } from "@/features/plants/list-presentation";
import { queryPlants } from "@/features/plants/query";
import { emptyQuery, type FilterKey } from "@/features/plants/search";
import { plantsTableColumns } from "@/features/plants/table-columns";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import type { ListLayout } from "@/features/wiki-pages/list-page/layout";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listControls } from "@/features/wiki-pages/list-page/sort";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { ScrollFade } from "@/ui/components/scroll-fade";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { Section } from "./section";

async function loadPlants() {
  const [data] = await Promise.all([
    readWebsiteView<PlantsTab<"items">>("plants/items"),
    prepareNameSearch(),
  ]);
  return data;
}

function PlantList({ data }: { data: PlantsTab<"items"> }) {
  const [layout, setLayout] = useState<ListLayout>("grid");
  const [query, setQuery] = useState(emptyQuery);
  const { title, searchLabel, placeholder, options, grid, virtualCardSize } =
    listPresentation("items");
  const { rows, total, groups } = queryPlants(data, query);
  const { sort, sorting, clear, clearFilters } = listControls(query, emptyQuery, options, setQuery);
  const onFilter = (key: FilterKey, values: string[]) =>
    setQuery((previous) => ({ ...previous, [key]: values }));
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ListToolbar
        title={title}
        searchLabel={searchLabel}
        placeholder={placeholder}
        query={query.q}
        onQueryChange={(q) => setQuery((previous) => ({ ...previous, q }))}
        sort={sort}
        layout={layout}
        onLayoutChange={setLayout}
        filters={
          <FilterPanel
            title={m.filter_title({ title: m.plant_items() })}
            groups={groups}
            query={query}
            total={total}
            onFilter={onFilter}
            onClear={clearFilters}
          />
        }
      />
      <ListResultsSummary
        total={total}
        chips={listFilterChips(groups, query, onFilter)}
        onClear={clearFilters}
      />
      <div className={layout === "table" ? "flex h-96 min-w-0 flex-col" : "@container"}>
        <ListResults
          layout={layout}
          resultKey={JSON.stringify([layout, query])}
          rows={rows}
          columns={plantsTableColumns("items", data)}
          getRowId={(row) => String(row.id)}
          label={m.table_title({ title: m.plant_items() })}
          sorting={sorting}
          grid={grid}
          virtualCardSize={virtualCardSize}
          renderCard={(row) =>
            "classificationTags" in row && (
              <PlantsCard item={row} showHarvest={query.sort.startsWith("harvestCount-")} />
            )
          }
          empty={<ListEmpty title={m.plant_items()} onClear={clear} />}
        />
      </div>
    </div>
  );
}

function Loading() {
  const { card, grid } = listPresentation("items");
  return (
    <div className="@container" role="status" aria-label={m.loading()}>
      <div className={grid.className}>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index}>{card}</div>
        ))}
      </div>
    </div>
  );
}

function LoadError({ retry }: { retry: () => void }) {
  return (
    <PageEmpty
      title={m.list_load_error({ title: m.nav_plants() })}
      description={m.check_connection()}
      icon={<WifiOffIcon />}
      action={<Button onClick={retry}>{m.reload()}</Button>}
    />
  );
}

export function Patterns() {
  const data = useResource(loadPlants);
  const [state, setState] = useState("results");
  const reset = () => setState("results");
  const states = [
    { value: "results", label: m.design_results() },
    { value: "loading", label: m.loading() },
    { value: "empty", label: m.design_empty() },
    { value: "error", label: m.design_error() },
  ];
  return (
    <>
      <Section title={m.rarity()}>
        <div className="flex flex-wrap items-center gap-4">
          {rarityNames.map((name, rarity) => (
            <div key={rarity} className="flex items-center gap-2">
              <RarityMarker rarity={rarity} />
              {name()}
            </div>
          ))}
        </div>
      </Section>
      <Section title={m.plant_items()}>
        <Tabs
          value={state}
          onValueChange={(value) => {
            if (typeof value === "string") setState(value);
          }}
        >
          <ScrollFade label={m.plant_items()}>
            <TabsList variant="marker" aria-label={m.plant_items()}>
              {states.map(({ value, label }) => (
                <TabsTrigger key={value} value={value}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </ScrollFade>
          <TabsContent value="results">
            {data?.status === "ready" ? (
              <PlantList data={data.value} />
            ) : data?.status === "error" ? (
              <LoadError retry={data.retry} />
            ) : (
              <Loading />
            )}
          </TabsContent>
          <TabsContent value="loading">
            <Loading />
          </TabsContent>
          <TabsContent value="empty">
            <ListEmpty title={m.plant_items()} onClear={reset} />
          </TabsContent>
          <TabsContent value="error">
            <LoadError retry={reset} />
          </TabsContent>
        </Tabs>
      </Section>
    </>
  );
}
