import { m } from "@/paraglide/messages.js";
import type { DetailField } from "@/features/wiki-pages/detail-page/detail-page";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/omnidex-detail-presentation";
import { addRelationField } from "@/features/omnidex/detail-relations";
import { ResourceImage } from "@/features/resources/resource-image";
import type { MiscellaneousDetail } from "./detail";

export function miscellaneousDetailPresentation(detail: {
  record: Pick<MiscellaneousDetail["record"], "name" | "image">;
  sourceTrees: MiscellaneousDetail["sourceTrees"];
}): OmnidexDetailPresentation {
  const fields: DetailField[] = [];
  addRelationField(fields, m.source_tree(), "miscellaneous-source-trees", detail.sourceTrees, {
    collapsible: false,
  });
  return {
    image: <ResourceImage image={detail.record.image} alt={detail.record.name} eager />,
    sourceFields: fields,
    sections: [],
  };
}
