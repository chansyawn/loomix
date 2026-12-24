import { m } from "@/paraglide/messages.js";
import { omnidexItem } from "@/features/omnidex/list-navigation";
import { ConceptIcon } from "@/features/omnidex/display/concept-icon";
import { DetailTags } from "@/features/wiki-pages/detail-page/field-value";
import { DetailRow } from "@/features/wiki-pages/detail-page/detail-field-list";
import { EntryList } from "@/features/wiki-pages/detail-page/entry-list";
import type { NeighborDetail } from "./data";
import { omnidexSearchForTag } from "@/features/omnidex/browse/search";
import { omnidexRelationEntry } from "@/features/omnidex/entry-detail/relation-fields";

export function NeighborPreferences({
  preferences,
}: {
  preferences: NeighborDetail["preferences"];
}) {
  return (
    <dl className="@container grid min-w-0 divide-y divide-dashed *:py-2 *:first:pt-0 *:last:pb-0">
      {preferences.map(({ level, icon, name, items, tags }) => (
        <DetailRow
          key={level}
          anchor={`preference-${level}`}
          highlightAnchor
          label={
            <span className="flex items-center gap-1.5 type-name text-foreground">
              <ConceptIcon icon={icon} />
              {name}
            </span>
          }
        >
          {items.length > 0 && (
            <EntryList
              label={m.specific_items()}
              entries={items.map((item) =>
                omnidexRelationEntry({ ...item, browsable: item.recordId !== null }),
              )}
            />
          )}
          {tags.length > 0 && (
            <DetailTags
              label={m.tag()}
              tags={tags.map((tag) => ({
                key: tag.id,
                name: tag.name,
                destination: tag.filterable
                  ? { to: omnidexItem.to, search: omnidexSearchForTag(tag.id) }
                  : undefined,
              }))}
            />
          )}
        </DetailRow>
      ))}
    </dl>
  );
}
