import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display/display-values";
import { RelatedItemsCell } from "@/features/omnidex/related-items-cell";
import type { PlantsTab } from "./data";
import {
  nameWithRarityColumn,
  omnidexColumnWidths,
  omnidexNameColumn,
  recordColumns,
  MembershipCell,
} from "@/features/omnidex/table-columns";
import {
  MissingCell,
  TextListCell,
  numericColumn,
  textColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { indexMembership } from "@/features/omnidex/data/membership";
import { seedSeries } from "./model";
import type { View } from "./search";
import { HarvestCell } from "./harvest-cell";

export type PlantsRow = PlantsTab["rows"][number];
type SeedRow = PlantsTab<"seeds">["rows"][number];

function isSeedRow(record: PlantsRow): record is SeedRow {
  return "productIds" in record;
}

function seedTableColumns(data?: PlantsTab<"seeds">): ListColumn<PlantsRow>[] {
  const widths = omnidexColumnWidths();
  const groups = data?.series ?? [];
  const products = new Map(data?.products.map((product) => [product.id, product]));
  const complete = groups.every((group) => group.plantIds !== null);
  return [
    omnidexNameColumn<PlantsRow>(),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: widths.attribute,
      cell: (record) =>
        isSeedRow(record) ? (
          <MembershipCell
            noun={m.search_series()}
            groups={seedSeries(record.productIds, groups)}
            complete={complete}
          />
        ) : null,
    },
    numericColumn("harvestCount", m.label_harvest_count(), widths.attribute, (record) =>
      isSeedRow(record) && record.harvestCount !== null
        ? m.harvest_times({ count: record.harvestCount })
        : null,
    ),
    {
      id: "products",
      header: m.related_plants(),
      width: widths.relations,
      cell: (record) =>
        isSeedRow(record) ? (
          <RelatedItemsCell
            label={m.related_plants()}
            items={record.productIds.map((id) => products.get(id) ?? { id })}
          />
        ) : null,
    },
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
    {
      id: "harvestCount",
      header: m.harvest_count_short(),
      companion: { id: "flowerColors", header: m.label_flower_color(), separator: "/" },
      width: widths.attribute,
      cell: (record) =>
        "classificationTags" in record ? (
          <HarvestCell harvestCount={record.harvestCount} flowerColors={record.flowerColors} />
        ) : null,
    },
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
    {
      id: "seeds",
      header: m.seeds(),
      width: widths.relation,
      cell: (record) =>
        "seeds" in record ? <RelatedItemsCell label={m.seeds()} items={record.seeds} /> : null,
    },
  ];
}

export function plantsTableColumns(view: View, data?: PlantsTab): ListColumn<PlantsRow>[] {
  if (view === "items") return itemTableColumns(data?.view === "items" ? data : undefined);
  if (view === "seeds") return seedTableColumns(data?.view === "seeds" ? data : undefined);
  const common = recordColumns<PlantsRow>();
  const widths = omnidexColumnWidths();
  if (view === "stocks")
    return [
      ...common,
      textColumn("category", m.category(), widths.attribute, (row) =>
        "stockCategory" in row ? stockCategoryLabel(row.stockCategory) : null,
      ),
      {
        id: "harvest",
        header: m.harvestable(),
        width: widths.relation,
        cell: (row) =>
          "harvest" in row && row.harvest ? (
            <RelatedItemsCell label={m.harvestable()} items={[row.harvest]} />
          ) : (
            <MissingCell />
          ),
      },
    ];
  return [
    ...common,
    {
      id: "categories",
      header: m.category(),
      width: widths.attribute,
      cell: (record) =>
        "categories" in record && <TextListCell label={m.category()} values={record.categories} />,
    },
    {
      id: "galaxies",
      header: m.label_growing_region(),
      width: widths.attribute,
      cell: (record) =>
        "galaxies" in record && (
          <TextListCell
            label={m.label_growing_region()}
            values={record.galaxies.map(({ label }) => label)}
          />
        ),
    },
    textColumn("harvestCounts", m.label_harvest_count(), widths.attribute, (record) =>
      "harvestCounts" in record ? record.harvestCounts.join(" / ") || null : null,
    ),
    {
      id: "flowerColors",
      header: m.label_flower_color(),
      width: widths.relation,
      cell: (record) =>
        "flowerColors" in record && (
          <TextListCell
            label={m.label_flower_color()}
            values={record.flowerColors.map(({ label }) => label)}
          />
        ),
    },
    {
      id: "seeds",
      header: m.seeds(),
      width: widths.relations,
      cell: (record) =>
        "seeds" in record ? <RelatedItemsCell label={m.seeds()} items={record.seeds} /> : null,
    },
    numericColumn("members", m.label_about_members(), widths.attribute, (record) =>
      "memberCount" in record && record.memberCount !== null ? String(record.memberCount) : null,
    ),
  ];
}
