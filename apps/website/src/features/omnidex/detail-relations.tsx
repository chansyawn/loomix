import type { CollectionMemberKind } from "@loomix/schema/catalog";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { CatalogEntrySummary } from "@loomix/schema/website-views/omnidex/data/entry";
import { relatedItemLocation } from "./entry-location";
import { collectionLabels } from "@loomix/schema/website-views/omnidex/collection-labels";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { ItemDisplayCard } from "./item-display-card";
import { quantityField, type DetailEntry } from "@/features/wiki-pages/detail-page/field-model";

export function collectionMembers(
  kind: CollectionMemberKind,
  items: readonly CatalogEntrySummary[] | null,
): { fields: DetailField[]; sections: DetailSection[] } {
  const { group, anchor, unit } = collectionLabels[kind];
  const title = `${group}成员`;
  return {
    fields: [
      quantityField("成员数量", items === null ? "尚未确认" : `${items.length} ${unit}`, anchor),
    ],
    sections: [
      {
        id: anchor,
        title,
        content: items?.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,7rem),1fr))] gap-2">
            {items.map((item) => (
              <li className="min-w-0" key={item.id}>
                <ItemDisplayCard item={item} variant="member" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {items === null ? `${title}尚未确认` : `该${group}暂无成员`}
          </p>
        ),
      },
    ],
  };
}

type RelatedEntry = Pick<CatalogEntrySummary, "id" | "name" | "image"> & {
  browsable?: boolean;
  cardBackground?: string | null;
  cookingProductId?: number;
  note?: string;
};

export function CatalogRelations({
  items,
  variant = "inline",
}: {
  items: readonly RelatedEntry[];
  variant?: "default" | "inline";
}) {
  return (
    <ul
      className={
        variant === "default"
          ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-2"
          : "flex flex-wrap gap-x-4 gap-y-2"
      }
    >
      {items.map((item) => (
        <li key={item.id} className="max-w-full min-w-0">
          <GameplayRelationItem
            variant={variant}
            name={item.name}
            media={cardFaceMedia(item.image, item.cardBackground)}
            note={item.note}
            destination={relatedItemLocation(item)}
          />
        </li>
      ))}
    </ul>
  );
}

export function addRelationField(
  fields: DetailField[],
  label: string,
  anchor: string,
  items: readonly RelatedEntry[],
  { collapsible = true }: { collapsible?: boolean } = {},
) {
  if (!items.length) return;
  fields.push({
    kind: "entries",
    label,
    anchor,
    value: items.map(catalogRelationEntry),
    moreLabel: collapsible ? `其他${label}` : undefined,
    fullWidth: items.length > 1,
  });
}

export function catalogRelationEntry(item: RelatedEntry): DetailEntry {
  return {
    key: item.id,
    name: item.name,
    image: item.image,
    cardBackground: item.cardBackground,
    note: item.note,
    destination: relatedItemLocation(item),
  };
}
