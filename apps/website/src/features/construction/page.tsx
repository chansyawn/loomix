import { useRouterState } from "@tanstack/react-router";
import { PaintRollerIcon, StampIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { OmnidexList, type ListPresentation } from "@/features/omnidex/list";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import {
  ItemDisplayCard,
  itemDisplayPresentation,
} from "@/features/omnidex/display/item-display-card";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { DecalGroupCard } from "./decal-group-card";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import { numericColumn, textListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { recordSort } from "@/features/wiki-pages/list-page/sort";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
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
function presentation(view: ConstructionView): ListPresentation<ConstructionView> {
  const label = view === "roads" ? m.construction_roads() : m.construction_decals();
  return {
    title: m.nav_construction(),
    tabs: [
      { value: "roads", label: m.construction_roads(), icon: <PaintRollerIcon /> },
      { value: "decalGroups", label: m.decal_groups(), icon: <StampIcon /> },
    ],
    searchLabel: m.search_name({ label }),
    options: recordSort.options(),
    ...(view === "roads" ? itemDisplayPresentation({ showSubtitle: false }) : wideCardPresentation),
    virtualCardSize: undefined,
  };
}
function columns(view: ConstructionView) {
  const columns = [
    omnidexNameColumn<Row>({ thumbnailSize: view === "roads" ? undefined : "wide", destination }),
    textListColumn<Row>("shops", m.nav_shops(), "relation", (row) =>
      row.shops.map((shop) => shop.name),
    ),
    numericColumn<Row>("price", m.purchase_offer(), "relation", (row) => row.price),
  ];
  if (view === "decalGroups")
    columns.push(
      textListColumn<Row>("decals", m.construction_decals(), "long", (row) =>
        row.decals.map((decal) => decal.name),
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
  onSearchChange: ListSearchChange<ConstructionSearch>;
}) {
  return (
    <OmnidexList
      presentation={presentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data[search.view].length > 0}
      result={queryConstruction(data[search.view], search)}
      columns={columns(search.view)}
      renderCard={(row) =>
        row.view === "roads" ? (
          <ItemDisplayCard item={row} destination={destination(row)} imageSize="compact" />
        ) : (
          <DecalGroupCard group={row} match={row.match} />
        )
      }
    />
  );
}
