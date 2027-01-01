import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display/display-values";
import { RelatedItemsCell } from "@/features/omnidex/related-items-cell";
import type { PlantsTab } from "./data";
import {
  MembershipCell,
  memberCountColumn,
  membershipColumn,
} from "@/features/omnidex/collection-columns";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import {
  MissingCell,
  textListColumn,
  textColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { seedSeries } from "./model";
import type { View } from "./search";
import { HarvestCell } from "./harvest-cell";
import { areaLoadColumn } from "@/features/omnidex/display/area-load";

export type PlantsRow = PlantsTab["rows"][number];

function harvestColumn(view: Exclude<View, "stocks">): ListColumn<PlantsRow> {
  return {
    id: "harvestCount",
    header: m.harvest_count_short(),
    value: (record) => ("harvestCount" in record ? record.harvestCount : null),
    companion:
      view === "seeds"
        ? undefined
        : { id: "flowerColors", header: m.label_flower_color(), separator: "/" },
    width: view === "series" ? "relation" : "attribute",
    cell: (record) =>
      "stockCategory" in record ? null : (
        <HarvestCell
          harvestCount={"harvestCounts" in record ? record.harvestCounts : record.harvestCount}
          flowerColors={"flowerColors" in record ? record.flowerColors : undefined}
        />
      ),
  };
}

function seedsColumn(width: "relation" | "long"): ListColumn<PlantsRow> {
  return {
    id: "seeds",
    header: m.seeds(),
    width,
    cell: (record) =>
      "seeds" in record ? <RelatedItemsCell label={m.seeds()} items={record.seeds} /> : null,
  };
}

function seedTableColumns(data?: PlantsTab<"seeds">): ListColumn<PlantsRow>[] {
  const groups = data?.series ?? [];
  const products = new Map(data?.products.map((product) => [product.id, product]));
  const complete = groups.every((group) => group.plantIds !== null);
  return [
    omnidexNameColumn<PlantsRow>({ sortableRarity: false }),
    harvestColumn("seeds"),
    areaLoadColumn<PlantsRow>(m.planting_load()),
    {
      id: "products",
      header: m.related_plants(),
      width: "long",
      cell: (record) =>
        "productIds" in record ? (
          <RelatedItemsCell
            label={m.related_plants()}
            items={record.productIds.map((id) => products.get(id) ?? { id })}
          />
        ) : null,
    },
    {
      id: "series",
      header: m.belongs_to_series(),
      width: "attribute",
      cell: (record) =>
        "productIds" in record ? (
          <MembershipCell
            noun={m.search_series()}
            groups={seedSeries(record.productIds, groups)}
            complete={complete}
          />
        ) : null,
    },
  ];
}

function itemTableColumns(data?: PlantsTab<"items">): ListColumn<PlantsRow>[] {
  const groups = data?.series ?? [];
  return [
    omnidexNameColumn<PlantsRow>(),
    textColumn("originGalaxy", m.label_growing_region(), "short", (record) =>
      "classificationTags" in record ? displayValues(record.originGalaxy) : null,
    ),
    harvestColumn("items"),
    areaLoadColumn<PlantsRow>(),
    textColumn("category", m.category(), "short", (record) =>
      "classificationTags" in record ? record.classificationTags.at(-1)?.label : null,
    ),
    membershipColumn("plant", groups, (group) => group.plantIds),
    seedsColumn("relation"),
  ];
}

function stockTableColumns(): ListColumn<PlantsRow>[] {
  return [
    omnidexNameColumn<PlantsRow>(),
    areaLoadColumn<PlantsRow>(),
    {
      id: "harvest",
      header: m.harvestable(),
      width: "relation",
      cell: (record) =>
        "stockCategory" in record && record.harvest ? (
          <RelatedItemsCell label={m.harvestable()} items={[record.harvest]} />
        ) : (
          <MissingCell />
        ),
    },
    textColumn("category", m.category(), "attribute", (record) =>
      "stockCategory" in record ? stockCategoryLabel(record.stockCategory) : null,
    ),
  ];
}

function seriesTableColumns(): ListColumn<PlantsRow>[] {
  return [
    omnidexNameColumn<PlantsRow>(),
    memberCountColumn((record) => ("memberCount" in record ? record.memberCount : null)),
    textListColumn("galaxies", m.label_growing_region(), "short", (record) =>
      "galaxies" in record ? record.galaxies : null,
    ),
    harvestColumn("series"),
    textListColumn("categories", m.category(), "attribute", (record) =>
      "categories" in record ? record.categories : null,
    ),
    seedsColumn("long"),
  ];
}

export function plantsTableColumns(view: View, data?: PlantsTab): ListColumn<PlantsRow>[] {
  switch (view) {
    case "items":
      return itemTableColumns(data?.view === "items" ? data : undefined);
    case "series":
      return seriesTableColumns();
    case "seeds":
      return seedTableColumns(data?.view === "seeds" ? data : undefined);
    case "stocks":
      return stockTableColumns();
  }
}
