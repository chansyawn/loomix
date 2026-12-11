import { m } from "@/paraglide/messages.js";
import { displayValues } from "../display-values";
import { Link } from "@tanstack/react-router";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { PlantsTab } from "./data";
import { catalogNameColumn, recordColumns, MembershipCell } from "../table-columns";
import { textColumn, tableLinkClassName } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { indexMembership } from "../data/membership";
import { seedSeries } from "./model";
import type { View } from "./search";
import { catalogEntryLocation, relatedItemLocation } from "../entry-location";
import { PlantSeedLinks } from "./seed-info";

export type PlantsRow = PlantsTab["rows"][number];
type SeedRow = PlantsTab<"seeds">["rows"][number];
type Product = PlantsTab<"seeds">["products"][number];
type Series = PlantsTab<"items">["series"][number];

function isSeedRow(record: PlantsRow): record is SeedRow {
  return "productIds" in record;
}

function MemberLinks({ groups, complete }: { groups: Series[]; complete: boolean }) {
  const origin = useOmnidexOrigin();
  return (
    <MembershipCell
      groups={groups}
      complete={complete}
      noun={m.search_series()}
      renderLink={(entry) => (
        <Link
          key={entry.id}
          {...catalogEntryLocation(entry)}
          state={{ omnidexOrigin: origin }}
          className={tableLinkClassName}
        >
          {entry.name}
        </Link>
      )}
    />
  );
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
            variant="inline"
            name={product.name}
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
    catalogNameColumn<PlantsRow>(),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: 200,
      cell: (record) =>
        isSeedRow(record) ? (
          <MemberLinks groups={seedSeries(record.productIds, groups)} complete={complete} />
        ) : null,
    },
    textColumn("harvestCount", "收获茬数", 112, (record) =>
      isSeedRow(record) && record.harvestCount !== null ? `${record.harvestCount} 茬` : null,
    ),
    {
      id: "products",
      header: m.related_plants(),
      width: 360,
      cell: (record) =>
        isSeedRow(record) ? <SeedProductLinks seed={record} itemRefs={products} /> : null,
    },
    descriptionColumn,
  ];
}

const descriptionColumn = textColumn<PlantsRow>("description", "描述", 320, (record) =>
  "description" in record ? record.description : null,
);

export function plantsTableColumns(view: View, data?: PlantsTab): ListColumn<PlantsRow>[] {
  if (view === "seeds") return seedTableColumns(data?.view === "seeds" ? data : undefined);
  const common = recordColumns<PlantsRow>();
  if (view === "stocks")
    return [
      ...common,
      textColumn("category", "分类", 112, (row) =>
        "stockCategory" in row ? row.stockCategory : null,
      ),
      {
        id: "harvest",
        header: m.harvestable(),
        width: 180,
        cell: (row) =>
          "harvest" in row && row.harvest ? (
            <GameplayRelationItem
              variant="inline"
              name={row.harvest.name}
              media={row.harvest.image}
              destination={catalogEntryLocation(row.harvest)}
            />
          ) : null,
      },
    ];
  const facts: ListColumn<PlantsRow>[] = [
    textColumn("flowerColors", "花色", 168, (record) =>
      "flowerColors" in record ? record.flowerColors.join("、") || null : null,
    ),
    {
      id: "seeds",
      header: m.seeds(),
      width: 192,
      cell: (record) => ("seeds" in record ? <PlantSeedLinks seeds={record.seeds} /> : null),
    },
  ];
  if (view === "series")
    return [
      ...common,
      textColumn("categories", "分类", 144, (record) =>
        "categories" in record ? record.categories.join("、") || null : null,
      ),
      textColumn("galaxies", "产区", 160, (record) =>
        "galaxies" in record ? record.galaxies.join("、") || null : null,
      ),
      textColumn("harvestCounts", "收获茬数", 112, (record) =>
        "harvestCounts" in record ? record.harvestCounts.join(" / ") || null : null,
      ),
      ...facts,
      textColumn("members", "成员数量", 128, (record) =>
        "memberCount" in record && record.memberCount !== null
          ? `${record.memberCount} 种植物`
          : null,
      ),
      descriptionColumn,
    ];
  const groups = data?.view === "items" ? data.series : [];
  const memberships = indexMembership(groups, (group) => group.plantIds);
  const complete = groups.every((entry) => entry.plantIds !== null);
  return [
    ...common,
    textColumn("category", "分类", 112, (record) =>
      "category" in record ? record.category : null,
    ),
    textColumn("originGalaxy", "产区", 160, (record) =>
      "category" in record ? displayValues(record.originGalaxy) : null,
    ),
    textColumn("harvestCount", "收获茬数", 112, (record) =>
      "category" in record ? record.harvestCount : null,
    ),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: 240,
      cell: (record) => (
        <MemberLinks groups={memberships.get(record.id) ?? []} complete={complete} />
      ),
    },
    ...facts,
    descriptionColumn,
  ];
}
