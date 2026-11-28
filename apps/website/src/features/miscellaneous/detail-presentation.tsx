import type { DetailField } from "../detail-page/detail-page";
import type { CatalogDetailPresentation } from "../omnidex/catalog-detail-presentation";
import { addRelationField } from "../omnidex/detail-relations";
import { RecordImage } from "../omnidex/record-image";
import type { MiscellaneousDetail } from "./detail";

export function miscellaneousDetailPresentation(
  detail: MiscellaneousDetail,
): CatalogDetailPresentation {
  const fields: DetailField[] = [];
  addRelationField(fields, "来源树木", "miscellaneous-source-trees", detail.sourceTrees, {
    collapsible: false,
  });
  return {
    image: <RecordImage image={detail.record.image} name={detail.record.name} eager />,
    fields,
    sections: [],
  };
}
