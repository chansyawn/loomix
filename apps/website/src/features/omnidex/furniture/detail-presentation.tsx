import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { collectionMembers } from "../detail-relations";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import type { FurnitureDetail } from "./detail";
import { FurnitureRecipes } from "./recipes";
import { quantityField, textField } from "@/features/wiki-pages/detail-page/field-model";
import { catalogTagField, type OverviewTag } from "../entry-detail/overview-tags";
import { furnitureRecipesAnchor } from "../entry-location";
import type { CardDetailsIndex } from "../entry-detail/card-data";
import { catalogCardsSection } from "../cards/detail-section";

export function furnitureDetailPresentation(
  detail: FurnitureDetail,
  tags: { furnitureType: readonly OverviewTag[]; furnitureSize: readonly OverviewTag[] },
  cards?: CardDetailsIndex,
): CatalogDetailPresentation {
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
        ? catalogTagField(m.furniture_type(), tags.furnitureType)
        : textField(m.furniture_type(), detail.record.furnitureType?.label),
    );
    fields.push(
      tags.furnitureSize.length
        ? catalogTagField(m.footprint(), tags.furnitureSize)
        : quantityField(m.footprint(), detail.record.size),
    );
    if (detail.record.inspoCards.length)
      sections.push(catalogCardsSection("inspoCard", detail.record.inspoCards, cards));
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
