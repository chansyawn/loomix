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
      addRelationField(fields, "可收获", "plant-harvest", [detail.record.harvest]);
    const sourceFields: DetailField[] = [];
    addSeedField(sourceFields, detail.seeds);
    return {
      image: <ResourceImage image={record.image} alt={record.name} eager />,
      classification: record.stockCategory,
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
    detail.kind === "item" ? [catalogTagField("产区", origins)] : plantSeriesFields(detail.record);
  const sourceFields: DetailField[] = [];
  const resultFields: DetailField[] = summary.harvestCounts.length
    ? [quantityField("收获茬数", `${summary.harvestCounts.join("、")} 茬`)]
    : [];
  const sections: DetailSection[] = [];
  if (detail.kind === "item") {
    addRelationField(sourceFields, "来源植株", "plant-stocks", detail.stocks);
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
            name: `${seed.name}的生长阶段`,
            destination: { ...catalogEntryLocation(seed), hash: "plant-growth-heading" },
          })),
        })),
      });
    addRelationField(sourceFields, "来源树木", "plant-source-trees", detail.sourceTrees, {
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
    classification: detail.kind === "item" ? detail.record.category : summary.categories.join("、"),
    fields,
    sourceFields,
    resultFields,
    sections,
  };
}
