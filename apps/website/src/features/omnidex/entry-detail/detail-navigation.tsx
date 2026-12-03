import { Link } from "@tanstack/react-router";
import type { DetailNavigation } from "@/features/wiki-pages/detail-page/detail-nav-group";
import { catalogEntryLocation, type OmnidexOrigin } from "../entry-location";
import type { DetailNavigationGroup } from "@loomix/schema/website-views/omnidex/entry-detail/detail-navigation-model";
import { RelationItemContent } from "@/features/entry-relations/gameplay-relation-item";

export function catalogEntryNavigation(
  groups: readonly DetailNavigationGroup[],
  origin: OmnidexOrigin | undefined,
): DetailNavigation | undefined {
  if (!groups.length) return undefined;
  return {
    title: "关联物品",
    lists: groups.map((group) => ({
      key: group.key,
      label: group.label,
      items: group.entries.map((entry) => ({
        key: entry.id,
        label: entry.label ?? entry.name,
        link: (
          <Link
            {...catalogEntryLocation(entry)}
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
