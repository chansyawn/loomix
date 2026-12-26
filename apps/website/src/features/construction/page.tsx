import { LeafIcon, PaintRollerIcon, StampIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { OmnidexList, type ListPresentation } from "@/features/omnidex/list";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import {
  ItemDisplayCard,
  itemDisplayPresentation,
} from "@/features/omnidex/display/item-display-card";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { SeasonMarked } from "@/features/seasons/marks";
import { ResourceImage } from "@/features/resources/resource-image";
import {
  WideCard,
  CardPhoto,
  wideCardPresentation,
} from "@/features/wiki-pages/list-page/wide-card";
import { DecalGroupCard } from "./decal-group-card";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import {
  numericColumn,
  textListColumn,
  textColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { recordSort } from "@/features/wiki-pages/list-page/sort";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { ConstructionData, ConstructionView, LucaFruit } from "./data";
import { constructionLocation } from "./location";
import {
  constructionSearch,
  emptyQuery,
  queryConstruction,
  queryFruits,
  fruitSource,
  type ConstructionSearch,
} from "./search";

type Row = ReturnType<typeof queryConstruction>["rows"][number];
const destination = (row: Row) => constructionLocation(row, row.match?.id);
function presentation(view: ConstructionView): ListPresentation<ConstructionView> {
  const label =
    view === "lucaFruits"
      ? m.luca_fruits()
      : view === "roads"
        ? m.construction_roads()
        : m.construction_decals();
  return {
    title: m.nav_construction(),
    tabs: [
      { value: "roads", label: m.construction_roads(), icon: <PaintRollerIcon /> },
      { value: "decalGroups", label: m.decal_groups(), icon: <StampIcon /> },
      { value: "lucaFruits", label: m.luca_fruits(), icon: <LeafIcon /> },
    ],
    searchLabel: m.search_name({ label }),
    options: recordSort.options(),
    ...(view === "roads" ? itemDisplayPresentation({ showSubtitle: false }) : wideCardPresentation),
    virtualCardSize: undefined,
  };
}
function fruitColumns() {
  return [
    omnidexNameColumn<LucaFruit>(),
    textColumn<LucaFruit>(
      "position",
      m.fruit_position(),
      "attribute",
      (entry) => entry.positionName,
    ),
    textColumn<LucaFruit>("source", m.acquisition(), "relation", (entry) =>
      fruitSource[entry.source](),
    ),
    textColumn<LucaFruit>("effect", m.effect_preview(), "long", (entry) => entry.description),
  ];
}

function FruitCard({ fruit }: { fruit: LucaFruit }) {
  return (
    <SeasonMarked layout="photo" themeSeasons={fruit.themeSeasons}>
      <WideCard
        name={fruit.name}
        destination={omnidexEntryLocation(fruit)}
        subtitle={[fruit.positionName, fruitSource[fruit.source]()]}
      >
        <CardPhoto image={fruit.preview}>
          <ResourceImage
            variant="sticker"
            image={fruit.image}
            alt=""
            className="absolute inset-e-1 bottom-1 size-10"
          />
        </CardPhoto>
      </WideCard>
    </SeasonMarked>
  );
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
  return (
    <OmnidexListLoading
      schema={constructionSearch}
      presentation={presentation}
      columns={(view) => (view === "lucaFruits" ? fruitColumns() : columns(view))}
      filterKeys={["shops", "rarities", "positions", "sources", "themeSeasons"]}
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
  if (search.view === "lucaFruits")
    return (
      <OmnidexList
        presentation={presentation(search.view)}
        search={search}
        onSearchChange={onSearchChange}
        emptyQuery={emptyQuery}
        hasEntries={data.lucaFruits.length > 0}
        result={queryFruits(data.lucaFruits, search)}
        columns={fruitColumns()}
        renderCard={(fruit) => <FruitCard fruit={fruit} />}
      />
    );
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
