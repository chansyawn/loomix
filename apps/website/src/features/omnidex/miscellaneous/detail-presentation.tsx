import type { DetailField } from "@/features/wiki-pages/detail-page/detail-page";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { addRelationField } from "../detail-relations";
import { ResourceImage } from "@/features/resources/resource-image";
import type { MiscellaneousDetail } from "./detail";

export function miscellaneousDetailPresentation(
  detail: MiscellaneousDetail,
): CatalogDetailPresentation {
  const fields: DetailField[] = [];
  addRelationField(fields, "来源树木", "miscellaneous-source-trees", detail.sourceTrees, {
    collapsible: false,
  });
  return {
    image: <ResourceImage image={detail.record.image} name={detail.record.name} eager />,
    sourceFields: fields,
    sections: [],
  };
}
