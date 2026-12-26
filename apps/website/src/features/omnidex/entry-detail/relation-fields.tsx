import { m } from "@/paraglide/messages.js";
import type { CollectionMemberKind } from "@loomix/schema/catalog";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { EntrySummary } from "../data/entry";
import type { CardReference } from "../cards/data";
import { relatedItemLocation } from "../entry-location";
import { collectionLabels } from "../collection-labels";
import { ItemDisplayCard } from "../display/item-display-card";
import { ItemWithCornerSticker } from "../display/item-with-corner-sticker";
import { quantityField, type DetailEntry } from "@/features/wiki-pages/detail-page/field-model";

type CollectionMember = EntrySummary & {
  inspoCard?: EntrySummary & { card: CardReference };
};

export function memberSection(
  id: string,
  title: string,
  items: readonly CollectionMember[],
): Extract<DetailSection, { relations: readonly unknown[] }> {
  return {
    id,
    title,
    layout: "members",
    relations: items.map((item) => ({
      key: item.id,
      name: item.name,
      aliases: item.inspoCard
        ? [...(item.aliases ?? []), item.inspoCard.name, ...(item.inspoCard.aliases ?? [])]
        : item.aliases,
      content: (
        <ItemWithCornerSticker sticker={item.inspoCard}>
          <ItemDisplayCard item={item} variant="member" />
        </ItemWithCornerSticker>
      ),
    })),
  };
}

export function collectionMembers(
  kind: CollectionMemberKind,
  items: readonly CollectionMember[] | null,
): { fields: DetailField[]; sections: DetailSection[] } {
  const { group, anchor } = collectionLabels[kind];
  const title = m.group_members({ group });
  return {
    fields: [quantityField(m.label_about_members(), items?.length ?? m.not_confirmed(), anchor)],
    sections: [
      items?.length
        ? memberSection(anchor, title, items)
        : {
            id: anchor,
            title,
            content: (
              <p className="type-body text-muted-foreground">
                {items === null ? m.unconfirmed_title({ title }) : m.group_empty({ group })}
              </p>
            ),
          },
    ],
  };
}

type RelatedEntry = EntrySummary & {
  browsable?: boolean;
  card?: CardReference;
  note?: string;
};

export function addRelationField(
  fields: DetailField[],
  label: string,
  anchor: string,
  items: readonly RelatedEntry[],
) {
  if (!items.length) return;
  fields.push({
    kind: items.length > 1 ? "inlineEntries" : "entries",
    label,
    anchor,
    value: items.map(omnidexRelationEntry),
  });
}

export function omnidexRelationEntry(item: RelatedEntry): DetailEntry {
  return {
    key: item.id,
    itemId: item.id,
    name: item.name,
    image: item.image,
    rarity: item.rarity,
    cardFace: item.card?.face,
    note: item.note,
    destination: relatedItemLocation(item),
  };
}
