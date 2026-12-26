import { m } from "@/paraglide/messages.js";
import type { DetailField } from "@/features/wiki-pages/detail-page/detail-page";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import { addRelationField } from "@/features/omnidex/entry-detail/relation-fields";
import { jellyGuides, jellyItemId } from "@/features/shops/guides";
import type { MiscellaneousDetail } from "./detail";

export function miscellaneousDetailPresentation(detail: {
  record: { id: number };
  sourceTrees: MiscellaneousDetail["sourceTrees"];
}): OmnidexDetailPresentation {
  const fields: DetailField[] = [];
  addRelationField(fields, m.source_tree(), "miscellaneous-source-trees", detail.sourceTrees);
  return {
    guides: detail.record.id === jellyItemId ? jellyGuides : undefined,
    sourceFields: fields,
    sections: [],
  };
}
