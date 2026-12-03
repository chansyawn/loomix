import { catalogSearchForTag } from "../browse/search";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { OverviewTag } from "@loomix/schema/website-views/omnidex/entry-detail/overview-tags";
export type { OverviewTag } from "@loomix/schema/website-views/omnidex/entry-detail/overview-tags";

export function catalogTagField(label: string, tags: readonly OverviewTag[]): DetailField {
  return {
    kind: "tags",
    label,
    fullWidth: tags.length > 1,
    value: tags.map(({ id, name, filterable }) => ({
      key: id ?? name,
      name,
      destination:
        filterable && id !== null ? { to: "/catalog", search: catalogSearchForTag(id) } : undefined,
    })),
  };
}
