import { LeafIcon, PaintRollerIcon, StampIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { guidePages } from "@/features/handbook/guide-pages";
import { OmnidexList, type ListPresentation } from "@/features/omnidex/list";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import {
  ItemDisplayCard,
  itemDisplayPresentation,
} from "@/features/omnidex/display/item-display-card";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { SeasonMarked } from "@/features/seasons/marks";
import { ResourceImage, ResourcePhoto } from "@/features/resources/resource-image";
import type { NeighborDirectory } from "@/features/neighbors/data";
import { FruitArtwork } from "./fruit-artwork";
import { WideCard, wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { DecalGroupCard } from "./decal-group-card";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import {
  numericColumn,
  TextCell,
  type ListColumn,
  textListColumn,
  textColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { recordSort } from "@/features/wiki-pages/list-page/sort";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { ConstructionData, ConstructionView } from "./data";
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
type Fruit = ReturnType<typeof queryFruits>["rows"][number];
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
    searchLabel:
      view === "lucaFruits"
        ? m.with_detail({
            label: m.search(),
            detail: [label, m.fruit_position(), m.acquisition(), m.nav_neighbors()].join(
              m.list_separator(),
            ),
          })
        : m.search_name({ label }),
    options: recordSort.options(),
    ...(view === "roads" ? itemDisplayPresentation({ showSubtitle: false }) : wideCardPresentation),
    virtualCardSize: undefined,
  };
}
function FruitSource({ fruit }: { fruit: Fruit }) {
  const label = fruitSource[fruit.source]();
  if (!fruit.neighbor) return label;
  return (
    <span className="inline-flex max-w-full items-center gap-1 align-middle">
      <span className="sr-only">{label} · </span>
      {fruit.neighbor.avatar && (
        <ResourceImage
          image={fruit.neighbor.avatar}
          alt=""
          variant="thumbnail"
          className="size-5 shrink-0"
        />
      )}
      <span className="min-w-0 wrap-anywhere">{fruit.neighbor.name}</span>
    </span>
  );
}

function fruitColumns(): ListColumn<Fruit>[] {
  return [
    omnidexNameColumn<Fruit>(),
    textColumn<Fruit>("position", m.fruit_position(), "short", (entry) => entry.positionName),
    {
      id: "source",
      header: m.acquisition(),
      width: "relation",
      cell: (fruit) => <FruitSource fruit={fruit} />,
    },
    {
      id: "effect",
      header: m.effect_preview(),
      width: "attribute",
      cell: (fruit) =>
        fruit.preview ? (
          <span className="block aspect-2/1 w-24 max-w-full drop-shadow-photo">
            <ResourcePhoto image={fruit.preview} alt={fruit.description ?? fruit.name} />
          </span>
        ) : (
          <TextCell value={fruit.description} />
        ),
    },
  ];
}

export function FruitCard({ fruit }: { fruit: Fruit }) {
  return (
    <SeasonMarked layout="photo" itemId={fruit.id} themeSeasons={fruit.themeSeasons}>
      <WideCard
        name={fruit.name}
        destination={omnidexEntryLocation(fruit)}
        subtitle={[fruit.positionName, <FruitSource key="source" fruit={fruit} />]}
      >
        <FruitArtwork fruit={fruit} />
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
  neighbors,
  search,
  onSearchChange,
}: {
  data: ConstructionData;
  neighbors?: NeighborDirectory;
  search: ConstructionSearch;
  onSearchChange: ListSearchChange<ConstructionSearch>;
}) {
  if (search.view === "lucaFruits")
    return (
      <OmnidexList
        guides={[guidePages.lucaFruit]}
        presentation={presentation(search.view)}
        search={search}
        onSearchChange={onSearchChange}
        emptyQuery={emptyQuery}
        hasEntries={data.lucaFruits.length > 0}
        result={queryFruits(data.lucaFruits, search, neighbors)}
        quickFilter="positions"
        columns={fruitColumns()}
        renderCard={(fruit) => <FruitCard fruit={fruit} />}
      />
    );
  return (
    <OmnidexList
      guides={[guidePages.planetBuilding, guidePages.roads, guidePages.roller, guidePages.capacity]}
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
