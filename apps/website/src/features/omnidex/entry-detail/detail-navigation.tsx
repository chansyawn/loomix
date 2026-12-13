import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import type { DetailNavigation } from "@/features/wiki-pages/detail-page/detail-nav-group";
import { omnidexEntryLocation, omnidexEntryPath } from "../entry-location";
import type { DetailNavigationGroup } from "./detail-navigation-model";
import { RelationItemContent } from "@/features/entry-relations/gameplay-relation-item";
import type { DetailFieldGroup } from "@/features/wiki-pages/detail-page/field-model";

function linkedEntries(groups: readonly DetailFieldGroup[]) {
  const linked = new Set<number>();
  for (const field of groups.flatMap((group) => group.fields)) {
    if (field.kind !== "entries" && field.kind !== "inlineEntries") continue;
    for (const entry of field.value) {
      const destination = entry.destination;
      const params = destination?.params;
      if (
        destination?.to === omnidexEntryPath &&
        params &&
        typeof params === "object" &&
        "id" in params
      )
        linked.add(Number(params.id));
      for (const link of entry.links ?? []) linked.add(link.id);
    }
  }
  return linked;
}

export function omnidexEntryNavigation(
  groups: readonly DetailNavigationGroup[],
  fields: readonly DetailFieldGroup[],
): DetailNavigation | undefined {
  const linked = linkedEntries(fields);
  const lists = groups.flatMap((group) => {
    const entries = group.entries.filter((entry) => !linked.has(entry.id));
    return entries.length ? [{ ...group, entries }] : [];
  });
  if (!lists.length) return undefined;
  return {
    title: m.related_items(),
    lists: lists.map((group) => ({
      key: group.key,
      label: group.label,
      items: group.entries.map((entry) => ({
        key: entry.id,
        label: entry.label ?? entry.name,
        aliases: entry.label ? [entry.name, ...(entry.aliases ?? [])] : entry.aliases,
        link: (
          <EntryLink {...omnidexEntryLocation(entry)}>
            <RelationItemContent
              name={entry.label ?? entry.name}
              media={entry.image}
              rarity={entry.rarity}
              layout="navigation"
            />
          </EntryLink>
        ),
      })),
    })),
  };
}
