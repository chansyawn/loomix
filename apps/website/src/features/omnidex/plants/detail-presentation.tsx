import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { addRelationField, collectionMembers } from "../detail-relations";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import { quantityField } from "@/features/wiki-pages/detail-page/field-model";
import { catalogTagField, type OverviewTag } from "../entry-detail/overview-tags";
import { catalogEntryLocation, plantDropsAnchor } from "../entry-location";
import type { PlantsDetail } from "./detail";
import { PlantDropsInfo } from "./related-items";
import { plantSeriesFields } from "./series-fields";
import { seedDetailPresentation } from "./seed-detail-presentation";
import { FlowerHybridization, flowerHybridizationSectionId } from "./flower-hybridization";

type PlantOrSeriesDetail = Extract<PlantsDetail, { kind: "item" | "series" }>;

function addSeedField(
  fields: DetailField[],
  seeds: Extract<PlantsDetail, { kind: "item" }>["seeds"],
) {
  if (!seeds.length) return;
  fields.push({
    kind: "entries",
    label: m.source_seed(),
    anchor: "plant-seeds",
    fullWidth: seeds.length > 2,
    value: seeds.map((seed) => ({
      key: seed.id,
      name: seed.name,
      image: seed.image,
      destination: { ...catalogEntryLocation(seed), hash: "plant-growth-heading" },
    })),
  });
}

export function plantsDetailPresentation(
  detail: PlantsDetail,
  origins: readonly OverviewTag[],
): CatalogDetailPresentation {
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
): CatalogDetailPresentation {
  const { record } = detail;
  const summary = record.summary;
  const fields: DetailField[] =
    detail.kind === "item"
      ? [catalogTagField(m.label_growing_region(), origins)]
      : plantSeriesFields(detail.record);
  const sourceFields: DetailField[] = [];
  const resultFields: DetailField[] = summary.harvestCounts.length
    ? [
        quantityField(
          m.label_harvest_count(),
          m.harvest_times({ count: summary.harvestCounts.join("、") }),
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
        fullWidth: true,
        value: detail.matureForms.map(({ key, stage, seeds }) => ({
          key,
          name: stage.name,
          image: stage.image,
          destination: catalogEntryLocation(stage),
          links: seeds.map((seed) => ({
            id: seed.id,
            name: m.seed_growth({ name: seed.name }),
            destination: { ...catalogEntryLocation(seed), hash: "plant-growth-heading" },
          })),
        })),
      });
    addRelationField(sourceFields, m.source_tree(), "plant-source-trees", detail.sourceTrees, {
      collapsible: false,
    });
    addSeedField(sourceFields, detail.seeds);
    if (detail.record.summary.drops.groups.length > 0)
      sections.push({
        id: plantDropsAnchor,
        title: m.produce_and_drops(),
        content: <PlantDropsInfo drops={detail.record.summary.drops} />,
      });
  }
  if (detail.hybridization.length)
    sections.push({
      id: flowerHybridizationSectionId,
      title: m.hybridization_recipe(),
      content: (
        <FlowerHybridization
          series={detail.hybridization}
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
