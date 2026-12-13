import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import {
  addRelationField,
  collectionMembers,
} from "@/features/omnidex/entry-detail/relation-fields";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import { quantityField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexTagField, type OverviewTag } from "@/features/omnidex/entry-detail/overview-tags";
import { omnidexEntryLocation, plantDropsAnchor } from "@/features/omnidex/entry-location";
import type { PlantsDetail } from "./detail";
import { PlantDropsInfo } from "./related-items";
import { plantSeriesFields } from "./series-fields";
import { seedDetailPresentation } from "./seed-detail-presentation";
import { FlowerBreeding, flowerBreedingSectionId } from "./flower-breeding";

type PlantOrSeriesDetail = Extract<PlantsDetail, { kind: "item" | "series" }>;

function addSeedField(
  fields: DetailField[],
  seeds: Extract<PlantsDetail, { kind: "item" }>["seeds"],
) {
  if (!seeds.length) return;
  fields.push({
    kind: seeds.length > 1 ? "inlineEntries" : "entries",
    label: m.source_seed(),
    anchor: "plant-seeds",
    value: seeds.map((seed) => ({
      key: seed.id,
      name: seed.name,
      image: seed.image,
      rarity: seed.rarity,
      destination: { ...omnidexEntryLocation(seed), hash: "plant-growth-heading" },
    })),
  });
}

export function plantsDetailPresentation(
  detail: PlantsDetail,
  origins: readonly OverviewTag[],
): OmnidexDetailPresentation {
  if (detail.kind === "harvestablePlant" || detail.kind === "growthStage") {
    const { record } = detail;
    const fields: DetailField[] = [];
    if (detail.kind === "harvestablePlant")
      addRelationField(fields, m.harvestable(), "plant-harvest", [detail.record.harvest]);
    const sourceFields: DetailField[] = [];
    addSeedField(sourceFields, detail.seeds);
    return {
      image: <ResourceImage image={record.image} alt={record.name} eager />,
      classification: stockCategoryLabel(record.stockCategory),
      resultFields: fields,
      sourceFields,
      sections: [],
    };
  }
  return detail.kind === "seed"
    ? seedDetailPresentation(detail)
    : plantOrSeriesPresentation(detail, origins);
}

function plantOrSeriesPresentation(
  detail: PlantOrSeriesDetail,
  origins: readonly OverviewTag[],
): OmnidexDetailPresentation {
  const { record } = detail;
  const summary = record.summary;
  const fields: DetailField[] =
    detail.kind === "item"
      ? [omnidexTagField(m.label_growing_region(), origins)]
      : plantSeriesFields(detail.record);
  const sourceFields: DetailField[] = [];
  const resultFields: DetailField[] = summary.harvestCounts.length
    ? [
        quantityField(
          m.label_harvest_count(),
          m.harvest_times({ count: summary.harvestCounts.join(m.list_separator()) }),
        ),
      ]
    : [];
  const sections: DetailSection[] = [];
  if (detail.kind === "item") {
    addRelationField(sourceFields, m.source_plant(), "plant-stocks", detail.stocks);
    if (detail.matureForms.length)
      sourceFields.push({
        kind: "entries",
        label: m.source_mature_plant(),
        anchor: "plant-mature",
        value: detail.matureForms.map(({ key, stage, seeds }) => ({
          key,
          name: stage.name,
          image: stage.image,
          rarity: stage.rarity,
          destination: omnidexEntryLocation({ id: stage.stageItemId }),
          links: seeds.map((seed) => ({
            id: seed.id,
            name: m.seed_growth({ name: seed.name }),
            destination: { ...omnidexEntryLocation(seed), hash: "plant-growth-heading" },
          })),
        })),
      });
    addRelationField(sourceFields, m.source_tree(), "plant-source-trees", detail.sourceTrees);
    const linkedSeeds = new Set(
      detail.matureForms.flatMap((form) => form.seeds.map((seed) => seed.id)),
    );
    addSeedField(
      sourceFields,
      detail.seeds.filter((seed) => !linkedSeeds.has(seed.id)),
    );
    if (detail.record.summary.drops.groups.length > 0)
      sections.push({
        id: plantDropsAnchor,
        title: m.produce_and_drops(),
        content: <PlantDropsInfo drops={detail.record.summary.drops} />,
      });
  }
  if (detail.breeding.length)
    sections.push({
      id: flowerBreedingSectionId,
      title: m.breeding_recipe(),
      content: (
        <FlowerBreeding
          series={detail.breeding}
          currentId={detail.kind === "item" ? detail.record.id : undefined}
        />
      ),
    });
  if (detail.kind === "series") {
    const members = collectionMembers("plant", detail.items);
    fields.push(...members.fields);
    sections.unshift(...members.sections);
  }
  return {
    image: <ResourceImage image={record.image} alt={record.name} eager />,
    fields,
    sourceFields,
    resultFields,
    sections,
  };
}
