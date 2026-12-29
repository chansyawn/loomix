import { m } from "@/paraglide/messages.js";
import type { DetailField } from "@/features/wiki-pages/detail-page/detail-page";
import { addRelationField, memberSection } from "@/features/omnidex/entry-detail/relation-fields";
import { areaLoadFields } from "@/features/omnidex/entry-detail/area-load";
import type { AreaLoadDetail } from "@/features/omnidex/entry-detail/document";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import type { PlantsDetail } from "./detail";
import { matureFormsCoverHarvests } from "./growth";
import { growthGuides } from "./guides";
import { growthSections } from "./growth-section";
import { quantityField } from "@/features/wiki-pages/detail-page/field-model";

export function seedDetailPresentation(
  detail: Extract<PlantsDetail, { kind: "seed" }>,
  areaLoad?: AreaLoadDetail,
): OmnidexDetailPresentation {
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
  if (detail.harvestCount !== null)
    resultFields.unshift(quantityField(m.label_harvest_count(), detail.harvestCount));
  const combined = matureFormsCoverHarvests(detail.growth, detail.harvests);
  const sections = growthSections(
    detail.growth,
    detail.record.id,
    growthGuides(detail.cultivation),
    combined ? "seed-plants" : undefined,
  );
  if (detail.harvests.length > 1) {
    resultFields.push(
      quantityField(
        m.harvestable(),
        m.variety_count({ count: detail.harvests.length }),
        "seed-plants",
      ),
    );
    if (!combined) sections.push(memberSection("seed-plants", m.harvestable(), detail.harvests));
  }
  return {
    classification: m.seeds(),
    fields: areaLoadFields(areaLoad, m.planting_load()),
    resultFields,
    relatedFields,
    sections,
  };
}
