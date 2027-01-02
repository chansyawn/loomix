import { LeafIcon, PaintRollerIcon, StampIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import type { ListPresentation } from "@/features/omnidex/list";
import { OmnidexListLoading } from "@/features/omnidex/list-loading";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import { ResourceImage, ResourcePhoto } from "@/features/resources/resource-image";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import {
  numericColumn,
  TextCell,
  type ListColumn,
  textListColumn,
  textColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { recordSort } from "@/features/wiki-pages/list-page/sort";
import type { ConstructionView } from "./data";
import { constructionLocation } from "./location";
import {
  constructionSearch,
  fruitSource,
  type queryConstruction,
  type queryFruits,
} from "./search";

type Row = ReturnType<typeof queryConstruction>["rows"][number];
export type Fruit = ReturnType<typeof queryFruits>["rows"][number];
export const destination = (row: Row) => constructionLocation(row, row.match?.id);
export function presentation(view: ConstructionView): ListPresentation<ConstructionView> {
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
export function FruitSource({ fruit }: { fruit: Fruit }) {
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

export function fruitColumns(): ListColumn<Fruit>[] {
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

export function columns(view: ConstructionView) {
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
