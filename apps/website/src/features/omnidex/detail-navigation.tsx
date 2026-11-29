import { Link } from "@tanstack/react-router";
import type { DetailNavigation } from "@/features/detail-page/detail-nav-group";
import { catalogEntryLocation, type OmnidexOrigin } from "./entry-location";
import { RecordImage } from "./record-image";
import type { DetailNavigationGroup } from "./detail-navigation-model";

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
            <span aria-hidden="true" className="size-6 shrink-0 overflow-hidden rounded-md">
              <RecordImage
                key={entry.image}
                image={entry.image}
                name={entry.name}
                inset="none"
                background="none"
                fallback="icon"
              />
            </span>
            <span className="min-w-0">{entry.label ?? entry.name}</span>
          </Link>
        ),
      })),
    })),
  };
}
