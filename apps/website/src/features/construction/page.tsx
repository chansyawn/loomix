import { useRouterState } from "@tanstack/react-router";
import { PaintRollerIcon, StampIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { OmnidexList, type ListPresentation } from "@/features/omnidex/list";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import {
  ItemDisplayCard,
  itemDisplayPresentation,
} from "@/features/omnidex/display/item-display-card";
import {
  CollectionDisplayCard,
  collectionPresentation,
} from "@/features/omnidex/display/collection-display-card";
import { recordColumns } from "@/features/omnidex/table-columns";
import { ResourceImage } from "@/features/resources/resource-image";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { recordSort } from "@/features/wiki-pages/list-page/sort";
import type { ConstructionData, ConstructionView } from "./data";
import { constructionLocation } from "./location";
import {
  constructionSearch,
  emptyQuery,
  queryConstruction,
  type ConstructionSearch,
} from "./search";

type Row = ReturnType<typeof queryConstruction>["rows"][number];
const destination = (row: Row) => constructionLocation(row, row.match?.id);
const aspect = 2;
function presentation(view: ConstructionView): ListPresentation<ConstructionView> {
  const label = view === "roads" ? m.construction_roads() : m.construction_decals();
  return {
    title: m.nav_construction(),
    tabs: [
      { value: "roads", label: m.construction_roads(), icon: <PaintRollerIcon /> },
      { value: "decalGroups", label: m.decal_groups(), icon: <StampIcon /> },
    ],
    searchLabel: m.search_name({ label }),
    placeholder: m.filter_search_text({ label }),
    options: recordSort.options(),
    ...(view === "roads" ? itemDisplayPresentation() : collectionPresentation(aspect)),
    virtualCardSize: undefined,
  };
}
function columns(view: ConstructionView) {
  const size = view === "roads" ? undefined : "wide";
  const columns = recordColumns<Row>(size, destination);
  columns.push(
    textColumn<Row>("shops", m.nav_shops(), 170, (row) =>
      row.shops.map((shop) => shop.name).join(m.list_separator()),
    ),
    textColumn<Row>("purchase", m.purchase_offer(), 180, (row) => row.price),
  );
  if (view === "decalGroups")
    columns.push(
      textColumn<Row>("decals", m.construction_decals(), 280, (row) =>
        row.decals.map((decal) => decal.name).join(m.list_separator()),
      ),
    );
  return columns;
}
export function ConstructionLoading() {
  const search = constructionSearch.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  return (
    <OmnidexListLoading
      presentation={presentation(search.view)}
      search={search}
      columns={columns(search.view)}
      selectedFilters={[...search.shops, ...search.rarities]}
    />
  );
}
export function ConstructionPage({
  data,
  search,
  onSearchChange,
}: {
  data: ConstructionData;
  search: ConstructionSearch;
  onSearchChange: (
    update: (previous: ConstructionSearch) => ConstructionSearch,
    replace?: boolean,
  ) => Promise<void>;
}) {
  return (
    <OmnidexList
      presentation={presentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      count={(view) => data[view].length}
      result={queryConstruction(data[search.view], search)}
      columns={columns(search.view)}
      renderCard={(row) =>
        row.view === "roads" ? (
          <ItemDisplayCard item={row} destination={destination(row)} subtitle={row.price} />
        ) : (
          <CollectionDisplayCard
            collection={row}
            destination={destination(row)}
            aspectRatio={aspect}
            memberCount={null}
            subtitle={[m.variety_count({ count: row.decals.length }), row.match?.name ?? row.price]
              .filter(Boolean)
              .join(" · ")}
            cover={
              <ResourceImage
                image={row.image}
                alt=""
                variant="cover"
                className="aspect-auto size-full"
              />
            }
          />
        )
      }
    />
  );
}
