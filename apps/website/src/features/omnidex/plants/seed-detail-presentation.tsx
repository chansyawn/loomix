import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { catalogRelationEntry } from "../detail-relations";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import type { PlantsDetail } from "./detail";
import { SeedGrowthStages } from "./seed-growth";
import { quantityField } from "@/features/wiki-pages/detail-page/field-model";

export function seedDetailPresentation(
  detail: Extract<PlantsDetail, { kind: "seed" }>,
): CatalogDetailPresentation {
  const { record } = detail;
  const { growth } = record;
  const fields: DetailField[] = [];
  const resultFields: DetailField[] = [];
  if (growth.kind === "crop" && growth.harvestCount !== null)
    resultFields.push(quantityField("收获茬数", `${growth.harvestCount} 茬`));
  const sections: DetailSection[] = [
    { id: "plant-growth-heading", title: "生长阶段", content: <SeedGrowthStages seed={record} /> },
  ];
  if (detail.items.length) {
    fields.push({
      kind: "entries",
      label: "关联植物",
      anchor: "seed-plants",
      value: detail.items.map(catalogRelationEntry),
      fullWidth: detail.items.length > 1,
    });
  } else {
    fields.push(quantityField("关联植物", "0 种植物"));
  }
  return {
    image: <ResourceImage image={record.image} name={record.name} eager />,
    classification: "种子",
    resultFields,
    relatedFields: fields,
    sections,
  };
}
