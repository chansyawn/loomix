import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display/display-values";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { PlantsTab } from "./data";
import {
  nameWithRarityColumn,
  omnidexNameColumn,
  recordColumns,
  MembershipCell,
} from "@/features/omnidex/table-columns";
import {
  MissingCell,
  numericColumn,
  textColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { indexMembership } from "@/features/omnidex/data/membership";
import { seedSeries } from "./model";
import type { View } from "./search";
import { omnidexEntryLocation, relatedItemLocation } from "@/features/omnidex/entry-location";
import { PlantSeedLinks } from "./seed-info";
import { HarvestCell } from "./harvest-cell";

export type PlantsRow = PlantsTab["rows"][number];
type SeedRow = PlantsTab<"seeds">["rows"][number];
type Product = PlantsTab<"seeds">["products"][number];

function isSeedRow(record: PlantsRow): record is SeedRow {
  return "productIds" in record;
}

function SeedProductLinks({
  seed,
  itemRefs,
}: {
  seed: SeedRow;
  itemRefs: ReadonlyMap<number, Product>;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      {seed.productIds.map((id) => {
        const product = itemRefs.get(id);
        return product ? (
          <GameplayRelationItem
            key={id}
            variant="table-link"
            name={product.name}
            rarity={product.rarity}
            media={cardFaceMedia(product.image, product.card?.face)}
            destination={relatedItemLocation(product)}
          />
        ) : (
          <span key={id} className="text-muted-foreground">
            {m.not_listed()}
          </span>
        );
      })}
    </div>
  );
}

function seedTableColumns(data?: PlantsTab<"seeds">): ListColumn<PlantsRow>[] {
  const groups = data?.series ?? [];
  const products = new Map(data?.products.map((product) => [product.id, product]));
  const complete = groups.every((group) => group.plantIds !== null);
  return [
    omnidexNameColumn<PlantsRow>(),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: 200,
      cell: (record) =>
        isSeedRow(record) ? (
          <MembershipCell
            noun={m.search_series()}
            groups={seedSeries(record.productIds, groups)}
            complete={complete}
          />
        ) : null,
    },
    numericColumn("harvestCount", m.label_harvest_count(), 112, (record) =>
      isSeedRow(record) && record.harvestCount !== null
        ? m.harvest_times({ count: record.harvestCount })
        : null,
    ),
    {
      id: "products",
      header: m.related_plants(),
      width: 360,
      cell: (record) =>
        isSeedRow(record) ? <SeedProductLinks seed={record} itemRefs={products} /> : null,
    },
  ];
}

function itemTableColumns(data?: PlantsTab<"items">): ListColumn<PlantsRow>[] {
  const origin = m.label_growing_region();
  const harvest = m.harvest_count_short();
  const color = m.label_flower_color();
  const category = m.category();
  const series = m.belongs_to_series();
  const seeds = m.seeds();
  const compact = [origin, harvest, color, category, series, seeds].every(
    (title) => title.length <= 4,
  );
  const widths = compact
    ? {
        name: 144,
        origin: 80,
        harvest: harvest.length + color.length <= 4 ? 120 : 136,
        category: 80,
        series: 96,
        seeds: 152,
      }
    : { name: 224, origin: 152, harvest: 192, category: 128, series: 144, seeds: 200 };
  const groups = data?.series ?? [];
  const memberships = indexMembership(groups, (group) => group.plantIds);
  const complete = groups.every((group) => group.plantIds !== null);
  return [
    nameWithRarityColumn<PlantsRow>(widths.name),
    textColumn("originGalaxy", origin, widths.origin, (record) =>
      "classificationTags" in record ? displayValues(record.originGalaxy) : null,
    ),
    {
      id: "harvestCount",
      header: harvest,
      companion: { id: "flowerColors", header: color, separator: "/" },
      width: widths.harvest,
      cell: (record) =>
        "classificationTags" in record ? (
          <HarvestCell harvestCount={record.harvestCount} flowerColors={record.flowerColors} />
        ) : null,
    },
    textColumn("category", category, widths.category, (record) =>
      "classificationTags" in record ? record.classificationTags.at(-1)?.label : null,
    ),
    {
      id: "series",
      header: series,
      width: widths.series,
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
      header: seeds,
      width: widths.seeds,
      cell: (record) => ("seeds" in record ? <PlantSeedLinks seeds={record.seeds} /> : null),
    },
  ];
}

export function plantsTableColumns(view: View, data?: PlantsTab): ListColumn<PlantsRow>[] {
  if (view === "items") return itemTableColumns(data?.view === "items" ? data : undefined);
  if (view === "seeds") return seedTableColumns(data?.view === "seeds" ? data : undefined);
  const common = recordColumns<PlantsRow>();
  if (view === "stocks")
    return [
      ...common,
      textColumn("category", m.category(), 112, (row) =>
        "stockCategory" in row ? stockCategoryLabel(row.stockCategory) : null,
      ),
      {
        id: "harvest",
        header: m.harvestable(),
        width: 180,
        cell: (row) =>
          "harvest" in row && row.harvest ? (
            <GameplayRelationItem
              variant="table-link"
              name={row.harvest.name}
              rarity={row.harvest.rarity}
              media={row.harvest.image}
              destination={omnidexEntryLocation(row.harvest)}
            />
          ) : (
            <MissingCell />
          ),
      },
    ];
  return [
    ...common,
    textColumn("categories", m.category(), 144, (record) =>
      "categories" in record ? record.categories.join(m.list_separator()) || null : null,
    ),
    textColumn("galaxies", m.label_growing_region(), 160, (record) =>
      "galaxies" in record
        ? record.galaxies.map(({ label }) => label).join(m.list_separator()) || null
        : null,
    ),
    textColumn("harvestCounts", m.label_harvest_count(), 112, (record) =>
      "harvestCounts" in record ? record.harvestCounts.join(" / ") || null : null,
    ),
    textColumn("flowerColors", m.label_flower_color(), 168, (record) =>
      "flowerColors" in record
        ? record.flowerColors.map(({ label }) => label).join(m.list_separator()) || null
        : null,
    ),
    {
      id: "seeds",
      header: m.seeds(),
      width: 192,
      cell: (record) => ("seeds" in record ? <PlantSeedLinks seeds={record.seeds} /> : null),
    },
    numericColumn("members", m.label_about_members(), 128, (record) =>
      "memberCount" in record && record.memberCount !== null ? String(record.memberCount) : null,
    ),
  ];
}
