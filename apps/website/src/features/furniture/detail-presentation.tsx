import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { collectionMembers } from "@/features/omnidex/entry-detail/relation-fields";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import type { FurnitureDetail } from "./detail";
import { guidePages } from "@/features/handbook/guide-pages";
import { FurnitureRecipes } from "./recipes";
import { quantityField, textField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexTagField, type OverviewTag } from "@/features/omnidex/entry-detail/overview-tags";
import { furnitureRecipesAnchor } from "@/features/omnidex/entry-location";
import type { CardDetailsIndex } from "@/features/omnidex/entry-detail/card-data";
import { omnidexCardsSection } from "@/features/omnidex/cards/detail-section";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { areaLoadFields } from "@/features/omnidex/entry-detail/area-load";
import type { AreaLoadDetail } from "@/features/omnidex/entry-detail/document";

export function furnitureDetailPresentation(
  detail: FurnitureDetail,
  tags: { furnitureType: readonly OverviewTag[]; furnitureSize: readonly OverviewTag[] },
  cards?: CardDetailsIndex,
  exclusive?: RewardRelations["exclusive"],
  areaLoad?: AreaLoadDetail,
): OmnidexDetailPresentation {
  if (detail.kind === "set") return collectionMembers("furniture", detail.items);
  const fields: DetailField[] = [];
  const sections: DetailSection[] = [];
  if (tags.furnitureType.length !== 1)
    fields.push(
      tags.furnitureType.length
        ? omnidexTagField(m.furniture_type(), tags.furnitureType)
        : textField(m.furniture_type(), detail.record.furnitureType?.label),
    );
  fields.push(
    tags.furnitureSize.length
      ? omnidexTagField(m.footprint(), tags.furnitureSize)
      : quantityField(m.footprint(), detail.record.size),
    ...areaLoadFields(areaLoad),
  );
  if (detail.recipes.length)
    sections.push({
      id: furnitureRecipesAnchor,
      title: m.crafting_recipe(),
      guides: detail.recipes.some((recipe) => recipe.craftingMaterials.length)
        ? [guidePages.trackingMaterials]
        : undefined,
      content: <FurnitureRecipes recipes={detail.recipes} />,
      count: detail.recipes.length,
    });
  if (detail.record.inspoCards.length)
    sections.push(omnidexCardsSection("inspoCard", detail.record.inspoCards, cards, exclusive));
  return { fields, sections };
}
