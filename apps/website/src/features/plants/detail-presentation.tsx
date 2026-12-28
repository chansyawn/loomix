import { stockCategoryLabel } from "./stock-category";
import { m } from "@/paraglide/messages.js";
import type { DetailField } from "@/features/wiki-pages/detail-page/detail-page";
import {
  addRelationField,
  collectionMembers,
} from "@/features/omnidex/entry-detail/relation-fields";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import { quantityField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexTagField, type OverviewTag } from "@/features/omnidex/entry-detail/overview-tags";
import { guidePages } from "@/features/handbook/guide-pages";
import { flowerGuides, growthGuides } from "./guides";
import type { GatheringGroup } from "@loomix/schema/website-resources";
import { GatheringRewards } from "@/features/handbook/activities/gathering/rewards";
import { gatheringCondition } from "@/features/handbook/activities/gathering/labels";
import { treeLocation } from "@/features/handbook/activities/gathering/location";
import { plantDropsAnchor } from "@/features/omnidex/entry-location";
import type { PlantsDetail } from "./detail";
import { PlantDropsInfo } from "./related-items";
import { plantSeriesFields } from "./series-fields";
import { seedDetailPresentation } from "./seed-detail-presentation";
import { FlowerBreedingChapter } from "./flower-breeding";
import { growthSections } from "./growth-section";
import { areaLoadFields } from "@/features/omnidex/entry-detail/area-load";
import type { AreaLoadDetail } from "@/features/omnidex/entry-detail/document";

export function plantsDetailPresentation(
  detail: PlantsDetail,
  origins: readonly OverviewTag[],
  felling?: GatheringGroup,
  areaLoad?: AreaLoadDetail,
): OmnidexDetailPresentation {
  if (detail.kind === "seed") return seedDetailPresentation(detail, areaLoad);

  const sourceFields: DetailField[] = [];
  const resultFields: DetailField[] = [];
  const sections =
    detail.kind === "series"
      ? []
      : growthSections(
          detail.growth,
          detail.record.id,
          growthGuides(detail.cultivation, detail.kind === "item" && detail.breeding.length > 0),
        );
  if (detail.kind === "item") {
    addRelationField(sourceFields, m.source_plant(), "plant-stocks", detail.stocks);
    if (detail.stocks.length) sourceFields.push(...areaLoadFields(areaLoad, m.stock_load()));
    addRelationField(sourceFields, m.source_tree(), "plant-source-trees", detail.sourceTrees);
    const { drops } = detail.record.summary;
    if (drops.groups.length || felling) {
      sections.push({
        id: plantDropsAnchor,
        title: m.produce_and_drops(),
        guides: [
          ...(detail.cultivation === "fruitTree" ? [guidePages.shakingTrees] : []),
          ...(felling ? [guidePages.felling] : []),
        ],
        link: felling && {
          label: m.handbook_tree_comparison(),
          destination: treeLocation(detail.record.id),
        },
        content: (
          <div className="@container grid min-w-0 gap-3">
            {!!drops.groups.length && <PlantDropsInfo drops={drops} />}
            {felling && (
              <div className="grid min-w-0 gap-1.5 not-first:border-t not-first:border-dashed not-first:pt-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="type-name">{m.tree_drops()}</h3>
                  <p className="type-caption text-muted-foreground">
                    {gatheringCondition(felling)}
                  </p>
                </div>
                <GatheringRewards group={felling} explainChance />
              </div>
            )}
          </div>
        ),
      });
    }
  }
  if (detail.kind !== "series")
    addRelationField(sourceFields, m.source_seed(), "plant-seeds", detail.seeds);

  if (detail.kind === "harvestablePlant" || detail.kind === "growthStage") {
    if (detail.kind === "harvestablePlant")
      addRelationField(resultFields, m.harvestable(), "plant-harvest", [detail.record.harvest]);
    return {
      classification: stockCategoryLabel(detail.record.stockCategory),
      fields: areaLoadFields(areaLoad),
      resultFields,
      sourceFields,
      sections,
    };
  }

  const fields: DetailField[] =
    detail.kind === "item"
      ? [omnidexTagField(m.label_growing_region(), origins)]
      : plantSeriesFields(detail.record);
  if (detail.kind === "item" && !detail.stocks.length) fields.push(...areaLoadFields(areaLoad));
  const { harvestCounts } = detail.record.summary;
  if (harvestCounts.length)
    resultFields.push(
      quantityField(m.label_harvest_count(), harvestCounts.join(m.list_separator())),
    );
  if (detail.kind === "series") {
    const members = collectionMembers("plant", detail.items);
    fields.push(...members.fields);
    sections.push(...members.sections);
  }
  for (const group of detail.breeding) {
    const multiple = detail.breeding.length > 1;
    sections.push({
      id: multiple ? `flower-breeding-${group.id}` : "flower-breeding",
      title: multiple ? m.flower_tree({ name: group.name }) : m.breeding_recipe(),
      guides: flowerGuides,
      renderChapter: (heading) => (
        <FlowerBreedingChapter
          heading={heading}
          group={group}
          currentId={detail.kind === "item" ? detail.record.id : undefined}
        />
      ),
    });
  }
  return { fields, sourceFields, resultFields, sections };
}
