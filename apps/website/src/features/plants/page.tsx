import { OmnidexList } from "@/features/omnidex/list";
import { m } from "@/paraglide/messages.js";
import type { PlantsTab } from "./data";
import { PlantsCard, PlantSeriesCard } from "./card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { queryPlants } from "./query";
import { emptyQuery } from "./search";
import type { PlantsSearch } from "./search";
import { plantsTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";

type SearchUpdate = PlantsSearch | ((previous: PlantsSearch) => PlantsSearch);

export function PlantsPage({
  data,
  search,
  onSearchChange,
}: {
  data: PlantsTab;
  search: PlantsSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      count={(view) => data.viewCounts[view]}
      result={queryPlants(data, search)}
      columns={plantsTableColumns(search.view, data)}
      renderCard={(row) => {
        if ("productIds" in row)
          return (
            <ItemDisplayCard
              item={row}
              subtitle={
                row.harvestCount !== null
                  ? m.harvest_times({ count: row.harvestCount })
                  : data.view === "seeds"
                    ? data.products.find((product) => row.productIds.includes(product.id))?.name
                    : null
              }
            />
          );
        if ("stockCategory" in row || "classificationTags" in row)
          return <PlantsCard item={row} showHarvest={search.sort.startsWith("harvestCount-")} />;
        return <PlantSeriesCard series={row} />;
      }}
    />
  );
}
