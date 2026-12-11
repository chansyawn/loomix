import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { addRelationField } from "../detail-relations";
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
  const relatedFields: DetailField[] = [];
  const resultFields: DetailField[] = [];
  addRelationField(resultFields, "可收获", "seed-plants", detail.harvests, { collapsible: false });
  addRelationField(
    resultFields,
    "可长成",
    resultFields.length ? "seed-grown-plants" : "seed-plants",
    detail.grownPlants,
    { collapsible: false },
  );
  addRelationField(
    relatedFields,
    "关联植物",
    resultFields.length ? "seed-related-plants" : "seed-plants",
    detail.relatedPlants,
    { collapsible: false },
  );
  if (growth.kind === "crop" && growth.harvestCount !== null)
    resultFields.push(quantityField("收获茬数", `${growth.harvestCount} 茬`));
  const sections: DetailSection[] = [
    {
      id: "plant-growth-heading",
      title: m.growth_stage(),
      content: <SeedGrowthStages seed={record} />,
    },
  ];
  return {
    image: <ResourceImage image={record.image} alt={record.name} eager />,
    classification: "种子",
    resultFields,
    relatedFields,
    sections,
  };
}
