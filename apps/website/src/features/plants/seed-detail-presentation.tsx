import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { addRelationField } from "@/features/omnidex/detail-relations";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/omnidex-detail-presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import type { PlantsDetail } from "./detail";
import { SeedGrowthStages } from "./seed-growth";
import { quantityField } from "@/features/wiki-pages/detail-page/field-model";

export function seedDetailPresentation(
  detail: Extract<PlantsDetail, { kind: "seed" }>,
): OmnidexDetailPresentation {
  const { record } = detail;
  const { growth } = record;
  const relatedFields: DetailField[] = [];
  const resultFields: DetailField[] = [];
  addRelationField(resultFields, m.harvestable(), "seed-plants", detail.harvests, {
    collapsible: false,
  });
  addRelationField(
    resultFields,
    m.grows_into(),
    resultFields.length ? "seed-grown-plants" : "seed-plants",
    detail.grownPlants,
    { collapsible: false },
  );
  addRelationField(
    relatedFields,
    m.related_plants(),
    resultFields.length ? "seed-related-plants" : "seed-plants",
    detail.relatedPlants,
    { collapsible: false },
  );
  if (growth.kind === "crop" && growth.harvestCount !== null)
    resultFields.push(
      quantityField(m.label_harvest_count(), m.harvest_times({ count: growth.harvestCount })),
    );
  const sections: DetailSection[] = [
    {
      id: "plant-growth-heading",
      title: m.growth_stage(),
      content: <SeedGrowthStages seed={record} />,
    },
  ];
  return {
    image: <ResourceImage image={record.image} alt={record.name} eager />,
    classification: m.seeds(),
    resultFields,
    relatedFields,
    sections,
  };
}
