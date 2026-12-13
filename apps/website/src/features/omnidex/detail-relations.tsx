import { m } from "@/paraglide/messages.js";
import type { CollectionMemberKind } from "@loomix/schema/catalog";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { OmnidexEntrySummary } from "./data/entry";
import type { CardReference } from "./cards/data";
import { relatedItemLocation } from "./entry-location";
import { collectionLabels } from "./collection-labels";
import { ItemDisplayCard } from "./item-display-card";
import { quantityField, type DetailEntry } from "@/features/wiki-pages/detail-page/field-model";

export function collectionMembers(
  kind: CollectionMemberKind,
  items: readonly Omit<OmnidexEntrySummary, "description">[] | null,
): { fields: DetailField[]; sections: DetailSection[] } {
  const { group, anchor, unit } = collectionLabels[kind];
  const title = m.group_members({ group });
  return {
    fields: [
      quantityField(
        m.label_about_members(),
        items === null ? m.not_confirmed() : `${items.length} ${unit}`,
        anchor,
      ),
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
            {items === null ? m.unconfirmed_title({ title }) : m.group_empty({ group })}
          </p>
        ),
      },
    ],
  };
}

type RelatedEntry = Pick<OmnidexEntrySummary, "id" | "name" | "image"> & {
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
    name: item.name,
    image: item.image,
    cardFace: item.card?.face,
    note: item.note,
    destination: relatedItemLocation(item),
  };
}
