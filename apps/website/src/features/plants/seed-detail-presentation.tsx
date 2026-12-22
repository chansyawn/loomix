import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { addRelationField, memberSection } from "@/features/omnidex/entry-detail/relation-fields";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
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
  if (detail.harvests.length === 1)
    addRelationField(resultFields, m.harvestable(), "seed-plants", detail.harvests);
  addRelationField(
    resultFields,
    m.grows_into(),
    detail.harvests.length ? "seed-grown-plants" : "seed-plants",
    detail.grownPlants,
  );
  addRelationField(
    relatedFields,
    m.related_plants(),
    detail.harvests.length || resultFields.length ? "seed-related-plants" : "seed-plants",
    detail.relatedPlants,
  );
  if (growth.kind === "crop" && growth.harvestCount !== null)
    resultFields.unshift(
      quantityField(m.label_harvest_count(), m.harvest_times({ count: growth.harvestCount })),
    );
  const sections: DetailSection[] = [
    {
      id: "plant-growth-heading",
      title: m.growth_stage(),
      content: <SeedGrowthStages seed={record} />,
    },
  ];
  if (detail.harvests.length > 1) {
    resultFields.push(
      quantityField(
        m.harvestable(),
        m.variety_count({ count: detail.harvests.length }),
        "seed-plants",
      ),
    );
    sections.push(memberSection("seed-plants", m.harvestable(), detail.harvests));
  }
  return {
    classification: m.seeds(),
    resultFields,
    relatedFields,
    sections,
  };
}
