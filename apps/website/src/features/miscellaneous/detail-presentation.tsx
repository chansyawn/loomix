import { m } from "@/paraglide/messages.js";
import type { DetailField } from "@/features/wiki-pages/detail-page/detail-page";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import { addRelationField } from "@/features/omnidex/entry-detail/relation-fields";
import type { MiscellaneousDetail } from "./detail";

export function miscellaneousDetailPresentation(detail: {
  sourceTrees: MiscellaneousDetail["sourceTrees"];
}): OmnidexDetailPresentation {
  const fields: DetailField[] = [];
  addRelationField(fields, m.source_tree(), "miscellaneous-source-trees", detail.sourceTrees);
  return {
    sourceFields: fields,
    sections: [],
  };
}
