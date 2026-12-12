import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { collectionMembers } from "@/features/omnidex/detail-relations";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/omnidex-detail-presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import type { FurnitureDetail } from "./detail";
import { FurnitureRecipes } from "./recipes";
import { quantityField, textField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexTagField, type OverviewTag } from "@/features/omnidex/entry-detail/overview-tags";
import { furnitureRecipesAnchor } from "@/features/omnidex/entry-location";
import type { CardDetailsIndex } from "@/features/omnidex/entry-detail/card-data";
import { omnidexCardsSection } from "@/features/omnidex/cards/detail-section";

export function furnitureDetailPresentation(
  detail: FurnitureDetail,
  tags: { furnitureType: readonly OverviewTag[]; furnitureSize: readonly OverviewTag[] },
  cards?: CardDetailsIndex,
): OmnidexDetailPresentation {
  const { record } = detail;
  const fields: DetailField[] = [];
  const classificationFields: DetailField[] = [];
  const sections: DetailSection[] = [];
  if (detail.kind === "set") {
    const members = collectionMembers("furniture", detail.items);
    fields.push(...members.fields);
    sections.push(...members.sections);
  } else {
    classificationFields.push(
      tags.furnitureType.length
        ? omnidexTagField(m.furniture_type(), tags.furnitureType)
        : textField(m.furniture_type(), detail.record.furnitureType?.label),
    );
    fields.push(
      tags.furnitureSize.length
        ? omnidexTagField(m.footprint(), tags.furnitureSize)
        : quantityField(m.footprint(), detail.record.size),
    );
    if (detail.record.inspoCards.length)
      sections.push(omnidexCardsSection("inspoCard", detail.record.inspoCards, cards));
    if (detail.recipes.length)
      sections.push({
        id: furnitureRecipesAnchor,
        title: m.crafting_recipe(),
        content: <FurnitureRecipes recipes={detail.recipes} />,
      });
  }
  return {
    image: (
      <ResourceImage
        image={record.image}
        alt={record.name}
        variant={detail.kind === "set" ? "cover" : "tile"}
        className={detail.kind === "set" ? "aspect-2/1" : undefined}
        eager
      />
    ),
    fields,
    classificationFields,
    sections,
  };
}
