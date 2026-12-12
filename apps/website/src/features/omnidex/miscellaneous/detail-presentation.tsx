import { m } from "@/paraglide/messages.js";
import type { DetailField } from "@/features/wiki-pages/detail-page/detail-page";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { addRelationField } from "../detail-relations";
import { ResourceImage } from "@/features/resources/resource-image";
import type { MiscellaneousDetail } from "./detail";

export function miscellaneousDetailPresentation(
  detail: MiscellaneousDetail,
): CatalogDetailPresentation {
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
