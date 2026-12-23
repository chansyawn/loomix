import { WifiOffIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { loadMiscellaneous } from "@/features/miscellaneous/data";
import { prepareNameSearch } from "@/features/name-search/matcher";
import {
  ItemDisplayCard,
  itemDisplayPresentation,
} from "@/features/omnidex/display/item-display-card";
import { prepareOmnidexEntry } from "@/features/omnidex/entry-detail/load";
import { omnidexDetailProps } from "@/features/omnidex/entry-detail/page";
import { itemLocation } from "@/features/omnidex/entry-location";
import { RarityDot, rarityNames } from "@/features/omnidex/display/rarity";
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
import { DetailFrame, DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { DetailOverview } from "@/features/wiki-pages/detail-page/overview";
import type { ListLayout } from "@/features/wiki-pages/list-page/layout";
import { ResultsTableSkeleton } from "@/features/wiki-pages/list-page/loading";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/wiki-pages/list-page/sort";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { cn } from "@/ui/lib/utils";
import { CardExamples } from "./card-examples";
import { Section } from "./section";

async function loadRarityExamples() {
  const { data } = await loadMiscellaneous();
  const examples = [
    ...data.items.map((item) => ({ item })),
    ...data.utilities.map((item) => ({ item, imageSize: "compact" as const })),
  ];
  return rarityNames.map((_, rarity) =>
    examples.find(({ item }) => item.rarity === rarity && item.image),
  );
}

function ItemExamples() {
  const examples = useResource(loadRarityExamples);
  const { grid, card } = itemDisplayPresentation({ showSubtitle: false });
  const items =
    examples?.status === "ready"
      ? examples.value.flatMap((example) => (example ? [example.item] : []))
      : [];
  return (
    <>
      <Section title={m.rarity()}>
        <div className="@container">
          <div className={grid.className}>
            {rarityNames.map((name, rarity) => {
              const example = examples?.status === "ready" && examples.value[rarity];
              return (
                <div key={rarity} className="min-w-0">
                  <div className="mb-2 flex items-center justify-center gap-2 wrap-anywhere">
                    <RarityDot rarity={rarity} />
                    {name()}
                  </div>
                  {example && <ItemDisplayCard {...example} />}
                  {examples?.status === "loading" && card}
                </div>
              );
            })}
          </div>
        </div>
        {examples?.status === "error" && <Button onClick={examples.retry}>{m.reload()}</Button>}
      </Section>
      {items.length > 0 && (
        <Section title="GameplayRelationItem">
          <div className="grid gap-4 @3xl/page:grid-cols-3">
            {(["primary", "row", "inline"] as const).map((layout) => (
              <div key={layout} className="flex min-w-0 flex-col gap-2">
                <code className="type-caption text-muted-foreground">{layout}</code>
                <ul className="grid flex-1 auto-rows-fr gap-2">
                  {items.map((item, index) => (
                    <li key={item.id} className="flex min-w-0 items-center">
                      <GameplayRelationItem
                        layout={layout}
                        name={item.name}
                        media={item.image}
                        rarity={item.rarity}
                        showRarity={layout === "primary"}
                        destination={index === 0 ? undefined : itemLocation(item)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

async function loadPlants() {
  const [data] = await Promise.all([
    readWebsiteView<PlantsTab<"items">>("plants/items"),
    prepareNameSearch(),
  ]);
  return data;
}

async function loadDetailExample() {
  const { rows } = await readWebsiteView<PlantsTab<"items">>("plants/items");
  const item =
    rows.find((row) => row.image && row.description && row.seeds.length && row.harvestCount) ??
    rows[0];
  return item ? prepareOmnidexEntry(String(item.id)).request : null;
}

function DetailExample() {
  const example = useResource(loadDetailExample);
  if (example?.status === "error") return <Button onClick={example.retry}>{m.reload()}</Button>;
  if (example?.status !== "ready")
    return <DetailPageLoading label={m.loading()} imageAspect="aspect-square" />;
  if (!example.value) return null;
  const detail = omnidexDetailProps(example.value);
  return (
    <DetailFrame image={detail.image} imageAspect={detail.imageAspect} navigation={null}>
      <DetailOverview {...detail} heading="h3" />
    </DetailFrame>
  );
}

function ListExample({
  layout,
  loading = false,
  children,
}: {
  layout: ListLayout;
  loading?: boolean;
  children: ReactNode;
}) {
  const table = layout === "table";
  return (
    <div
      className={table ? "-mx-1 max-h-[min(30rem,70svh)] overflow-auto" : "contents"}
      data-scroll-restoration-id={table ? "design-table" : undefined}
    >
      <div
        className={cn("@container min-w-0", table && "px-1")}
        aria-busy={loading || undefined}
        aria-label={loading ? m.loading() : undefined}
      >
        <div className={cn("flex flex-col", table && "table-track")}>{children}</div>
      </div>
    </div>
  );
}

function PlantList({
  data,
  layout,
  onLayoutChange,
}: {
  data: PlantsTab<"items">;
  layout: ListLayout;
  onLayoutChange: (layout: ListLayout) => void;
}) {
  const [query, setQuery] = useState(() => ({ ...emptyQuery(), rarities: ["0"] }));
  const { title, searchLabel, options, grid, virtualCardSize } = listPresentation("items");
  const { rows, total, groups } = queryPlants(data, query);
  const { sort, sorting, clear, clearFilters } = listControls(query, emptyQuery, options, setQuery);
  const onFilter = (key: FilterKey, values: string[]) =>
    setQuery((previous) => ({ ...previous, [key]: values }));
  const chips = listFilterChips(groups, query, onFilter);
  return (
    <ListExample layout={layout}>
      <ListToolbar
        summary={{ total, chips, onClear: clearFilters }}
        title={title}
        searchLabel={searchLabel}
        query={query.q}
        onQueryChange={(q) => setQuery((previous) => ({ ...previous, q }))}
        sort={sort}
        layout={layout}
        onLayoutChange={onLayoutChange}
        filters={
          <FilterPanel
            title={m.filter_title({ title: m.plant_items() })}
            groups={groups}
            query={query}
            total={total}
            selectedCount={chips.length}
            onFilter={onFilter}
            onClear={clearFilters}
          />
        }
      />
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
    </ListExample>
  );
}

function Loading({ layout }: { layout: ListLayout }) {
  const { title, searchLabel, options, card, grid } = listPresentation("items");
  return (
    <ListExample layout={layout} loading>
      <ListToolbar
        title={title}
        searchLabel={searchLabel}
        layout={layout}
        query=""
        sort={{ value: "original", options }}
        summary={{ total: null, selectedCount: 0 }}
      />
      {layout === "table" ? (
        <div aria-hidden="true" className="contents">
          <ResultsTableSkeleton
            columns={plantsTableColumns("items")}
            sort={{ value: "original", options }}
          />
        </div>
      ) : (
        <div className={grid.className}>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index}>{card}</div>
          ))}
        </div>
      )}
    </ListExample>
  );
}

function LoadError({ retry }: { retry: () => void }) {
  return (
    <PageEmpty
      title={m.list_load_error({ title: m.nav_plants() })}
      description={m.check_connection()}
      icon={<WifiOffIcon />}
      action={
        <Button variant="primary" onClick={retry}>
          {m.reload()}
        </Button>
      }
    />
  );
}

export function Patterns() {
  const data = useResource(loadPlants);
  const [state, setState] = useState("results");
  const [layout, setLayout] = useState<ListLayout>("grid");
  const reset = () => setState("results");
  const states = [
    { value: "results", label: m.design_results() },
    { value: "loading", label: m.loading() },
    { value: "empty", label: m.design_empty() },
    { value: "error", label: m.design_error() },
  ];
  return (
    <>
      <ItemExamples />
      <Section title={m.card_view()}>
        <CardExamples />
      </Section>
      <Section title={m.detail()}>
        <DetailExample />
      </Section>
      <Section title={m.plant_items()}>
        <Tabs
          value={state}
          onValueChange={(value) => {
            if (typeof value === "string") setState(value);
          }}
        >
          <TabsList aria-label={m.plant_items()}>
            {states.map(({ value, label }) => (
              <TabsTrigger key={value} value={value}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="results">
            {data?.status === "ready" ? (
              <PlantList data={data.value} layout={layout} onLayoutChange={setLayout} />
            ) : data?.status === "error" ? (
              <LoadError retry={data.retry} />
            ) : (
              <Loading layout={layout} />
            )}
          </TabsContent>
          <TabsContent value="loading">
            <Loading layout={layout} />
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
