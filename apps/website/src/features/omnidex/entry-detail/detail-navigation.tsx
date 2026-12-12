import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { DetailNavigation } from "@/features/wiki-pages/detail-page/detail-nav-group";
import { omnidexEntryLocation, type OmnidexOrigin } from "../entry-location";
import type { DetailNavigationGroup } from "./detail-navigation-model";
import { RelationItemContent } from "@/features/entry-relations/gameplay-relation-item";

export function omnidexEntryNavigation(
  groups: readonly DetailNavigationGroup[],
  origin: OmnidexOrigin | undefined,
): DetailNavigation | undefined {
  if (!groups.length) return undefined;
  return {
    title: m.related_items(),
    lists: groups.map((group) => ({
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
