import { OmnidexList } from "@/features/omnidex/list";
import { m } from "@/paraglide/messages.js";
import type { PlantsTab } from "./data";
import { plantingGuides } from "./guides";
import { PlantsCard, PlantSeriesCard } from "./card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { areaLoadSubtitle } from "@/features/omnidex/display/area-load";
import { useResource } from "@/features/resources/use-resource";
import { loadPlantSeriesPreviews } from "./series-preview";
import { queryPlants } from "./query";
import { emptyQuery } from "./search";
import type { PlantsSearch } from "./search";
import { plantsTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";

export function PlantsPage({
  data,
  search,
  onSearchChange,
}: {
  data: PlantsTab;
  search: PlantsSearch;
  onSearchChange: ListSearchChange<PlantsSearch>;
}) {
  const previews = useResource(
    data.view === "series" && search.layout === "grid" ? loadPlantSeriesPreviews : undefined,
  );
  return (
    <OmnidexList
      guides={plantingGuides}
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data.rows.length > 0}
      result={queryPlants(data, search)}
      columns={plantsTableColumns(search.view, data)}
      renderCard={(row) => {
        if ("productIds" in row)
          return (
            <ItemDisplayCard
              item={row}
              subtitle={
                areaLoadSubtitle(row.areaLoad, search.sort) ??
                (row.harvestCount !== null
                  ? m.harvest_times({ count: row.harvestCount })
                  : data.view === "seeds"
                    ? data.products.find((product) => row.productIds.includes(product.id))?.name
                    : null)
              }
            />
          );
        if ("stockCategory" in row || "classificationTags" in row)
          return <PlantsCard item={row} sort={search.sort} />;
        const images = previews?.status === "ready" ? previews.value.get(row.id) : undefined;
        return <PlantSeriesCard series={row} images={images} />;
      }}
    />
  );
}
