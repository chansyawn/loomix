import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display/display-values";
import { RelatedItemsCell } from "@/features/omnidex/related-items-cell";
import type { PlantsTab } from "./data";
import {
  nameWithRarityColumn,
  omnidexColumnWidths,
  omnidexNameColumn,
  MembershipCell,
} from "@/features/omnidex/table-columns";
import {
  MissingCell,
  TextListCell,
  textColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { indexMembership } from "@/features/omnidex/data/membership";
import { seedSeries } from "./model";
import type { View } from "./search";
import { HarvestCell } from "./harvest-cell";

export type PlantsRow = PlantsTab["rows"][number];

function harvestColumn(view: Exclude<View, "stocks">): ListColumn<PlantsRow> {
  const widths = omnidexColumnWidths();
  return {
    id: "harvestCount",
    header: m.harvest_count_short(),
    companion:
      view === "seeds"
        ? undefined
        : { id: "flowerColors", header: m.label_flower_color(), separator: "/" },
    width: view === "series" ? widths.relation : widths.attribute,
    cell: (record) =>
      "stockCategory" in record ? null : (
        <HarvestCell
          harvestCount={"harvestCounts" in record ? record.harvestCounts : record.harvestCount}
          flowerColors={"flowerColors" in record ? record.flowerColors : undefined}
        />
      ),
  };
}

function seedsColumn(width: number): ListColumn<PlantsRow> {
  return {
    id: "seeds",
    header: m.seeds(),
    width,
    cell: (record) =>
      "seeds" in record ? <RelatedItemsCell label={m.seeds()} items={record.seeds} /> : null,
  };
}

function seedTableColumns(data?: PlantsTab<"seeds">): ListColumn<PlantsRow>[] {
  const widths = omnidexColumnWidths();
  const groups = data?.series ?? [];
  const products = new Map(data?.products.map((product) => [product.id, product]));
  const complete = groups.every((group) => group.plantIds !== null);
  return [
    omnidexNameColumn<PlantsRow>(),
    {
      id: "products",
      header: m.related_plants(),
      width: widths.relations,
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
      width: widths.attribute,
      cell: (record) =>
        "productIds" in record ? (
          <MembershipCell
            noun={m.search_series()}
            groups={seedSeries(record.productIds, groups)}
            complete={complete}
          />
        ) : null,
    },
    harvestColumn("seeds"),
  ];
}

function itemTableColumns(data?: PlantsTab<"items">): ListColumn<PlantsRow>[] {
  const widths = omnidexColumnWidths();
  const groups = data?.series ?? [];
  const memberships = indexMembership(groups, (group) => group.plantIds);
  const complete = groups.every((group) => group.plantIds !== null);
  return [
    nameWithRarityColumn<PlantsRow>(),
    textColumn("originGalaxy", m.label_growing_region(), widths.short, (record) =>
      "classificationTags" in record ? displayValues(record.originGalaxy) : null,
    ),
    harvestColumn("items"),
    textColumn("category", m.category(), widths.short, (record) =>
      "classificationTags" in record ? record.classificationTags.at(-1)?.label : null,
    ),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: widths.attribute,
      cell: (record) => (
        <MembershipCell
          noun={m.search_series()}
          groups={memberships.get(record.id) ?? []}
          complete={complete}
        />
      ),
    },
    seedsColumn(widths.relation),
  ];
}

function stockTableColumns(): ListColumn<PlantsRow>[] {
  const widths = omnidexColumnWidths();
  return [
    nameWithRarityColumn<PlantsRow>(),
    {
      id: "harvest",
      header: m.harvestable(),
      width: widths.relation,
      cell: (record) =>
        "stockCategory" in record && record.harvest ? (
          <RelatedItemsCell label={m.harvestable()} items={[record.harvest]} />
        ) : (
          <MissingCell />
        ),
    },
    textColumn("category", m.category(), widths.attribute, (record) =>
      "stockCategory" in record ? stockCategoryLabel(record.stockCategory) : null,
    ),
  ];
}

function seriesTableColumns(): ListColumn<PlantsRow>[] {
  const widths = omnidexColumnWidths();
  return [
    nameWithRarityColumn<PlantsRow>(),
    textColumn("members", m.label_about_members(), widths.attribute, (record) =>
      "memberCount" in record ? record.memberCount : null,
    ),
    {
      id: "galaxies",
      header: m.label_growing_region(),
      width: widths.short,
      cell: (record) =>
        "galaxies" in record && (
          <TextListCell
            label={m.label_growing_region()}
            values={record.galaxies.map(({ label }) => label)}
          />
        ),
    },
    harvestColumn("series"),
    {
      id: "categories",
      header: m.category(),
      width: widths.attribute,
      cell: (record) =>
        "categories" in record && <TextListCell label={m.category()} values={record.categories} />,
    },
    seedsColumn(widths.relations),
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
