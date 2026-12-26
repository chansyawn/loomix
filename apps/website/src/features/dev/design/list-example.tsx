import { useState } from "react";
import { prepareNameSearch } from "@/features/name-search/matcher";
import { selectedFilterCount } from "@/features/omnidex/filters/filter-types";
import { OmnidexResults } from "@/features/omnidex/list";
import { PlantsCard } from "@/features/plants/card";
import type { PlantsTab } from "@/features/plants/data";
import { listPresentation } from "@/features/plants/list-presentation";
import { queryPlants } from "@/features/plants/query";
import { emptyQuery, filterKeys, plantsSearchSchema } from "@/features/plants/search";
import { plantsTableColumns } from "@/features/plants/table-columns";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { ListChoiceToggle } from "@/features/wiki-pages/list-page/choice-filter";
import { ListPlaceholder } from "@/features/wiki-pages/list-page/loading";
import tableStyles from "@/features/wiki-pages/list-page/table.module.css";
import { LoadError } from "@/features/wiki-pages/page-states";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";

async function loadPlants() {
  const [data] = await Promise.all([
    readWebsiteView<PlantsTab<"items">>("plants/items"),
    prepareNameSearch(),
  ]);
  return data;
}

export function ListExample() {
  const data = useResource(loadPlants);
  const [state, setState] = useState("");
  const [search, setSearch] = useState(() => plantsSearchSchema.parse({ rarities: ["0"] }));
  const { layout } = search;
  const presentation = listPresentation("items");
  const { title, searchLabel, options, grid, card } = presentation;
  const loading = state === "loading" || data?.status === "loading";
  const plants = data?.status === "ready" ? data.value : undefined;
  const result = plants && queryPlants(plants, search);

  return (
    <>
      <ListChoiceToggle
        label={m.plant_items()}
        value={state}
        onChange={setState}
        allLabel={m.design_results()}
        options={[
          { value: "loading", label: m.loading() },
          { value: "empty", label: m.design_empty() },
          { value: "error", label: m.design_error() },
        ]}
      />
      <div
        className="-mx-1 h-[min(30rem,70svh)] scrollbar-gutter-stable overflow-auto"
        data-scroll-restoration-id="design-list"
        aria-busy={loading}
      >
        <div className="@container min-w-0 px-1">
          <div className={cn("flex flex-col", layout === "table" && tableStyles.track)}>
            {state === "error" || data?.status === "error" ? (
              <LoadError
                heading="h2"
                title={m.list_load_error({ title })}
                retry={data?.status === "error" ? data.retry : () => setState("")}
              />
            ) : loading || !result ? (
              <ListPlaceholder
                grid={grid}
                card={card}
                columns={plantsTableColumns("items")}
                selectedCount={selectedFilterCount(search, filterKeys)}
                toolbar={{
                  title,
                  searchLabel,
                  layout,
                  query: search.q,
                  sort: { value: search.sort, options },
                }}
              />
            ) : (
              <OmnidexResults
                presentation={presentation}
                label={m.plant_items()}
                layout={layout}
                quickFilter="groups"
                onChange={(next) => {
                  setState("");
                  setSearch({ ...next, view: "items" });
                }}
                emptyQuery={emptyQuery}
                hasEntries
                result={state === "empty" ? { ...result, rows: [], total: 0 } : result}
                columns={plantsTableColumns("items", plants)}
                renderCard={(row) =>
                  "classificationTags" in row && (
                    <PlantsCard item={row} showHarvest={search.sort.startsWith("harvestCount-")} />
                  )
                }
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}
