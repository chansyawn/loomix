import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { DetailNavigation } from "@/features/wiki-pages/detail-page/detail-nav-group";
import { omnidexEntryLocation, type OmnidexOrigin } from "../entry-location";
import type { DetailNavigationGroup } from "./detail-navigation-model";
import { RelationItemContent } from "@/features/entry-relations/gameplay-relation-item";
import type { OmnidexDetailPresentation } from "./omnidex-detail-presentation";

function growthLinks({ sourceFields, resultFields, relatedFields }: OmnidexDetailPresentation) {
  const linked = new Set<number | string>();
  for (const field of [sourceFields, resultFields, relatedFields].flat()) {
    if (field?.kind !== "entries" && field?.kind !== "inlineEntries") continue;
    for (const entry of field.value) {
      linked.add(entry.key);
      for (const link of entry.links ?? []) linked.add(link.id);
    }
  }
  return linked;
}

export function omnidexEntryNavigation(
  groups: readonly DetailNavigationGroup[],
  origin: OmnidexOrigin | undefined,
  presentation: OmnidexDetailPresentation,
): DetailNavigation | undefined {
  const lists = groups.flatMap((group) => {
    if (group.key !== "growth") return [group];
    const linked = growthLinks(presentation);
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
        link: (
          <Link
            {...omnidexEntryLocation(entry)}
            state={{ omnidexOrigin: origin }}
            resetScroll={false}
          >
            <RelationItemContent
              name={entry.label ?? entry.name}
              media={entry.image}
              layout="navigation"
            />
          </Link>
        ),
      })),
    })),
  };
}
