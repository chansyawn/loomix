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
  let classification: string | null = null;
  if (detail.kind === "set") {
    const members = collectionMembers("furniture", detail.items);
    fields.push(...members.fields);
    sections.push(...members.sections);
  } else {
    classification = tags.furnitureType.length
      ? (detail.record.furnitureCategory ?? detail.record.category)
      : detail.record.category;
    classificationFields.push(
      tags.furnitureType.length
        ? catalogTagField("家具类型", tags.furnitureType)
        : textField(
            "家具类型",
            detail.record.furnitureCategory === detail.record.category
              ? null
              : detail.record.furnitureCategory,
          ),
    );
    fields.push(
      tags.furnitureSize.length
        ? catalogTagField("占地尺寸", tags.furnitureSize)
        : quantityField("占地尺寸", detail.record.size),
    );
    if (detail.record.inspoCards.length)
      sections.push(
        catalogCardsSection(
          "inspoCard",
          detail.record.inspoCards,
          record.name,
          cards,
          detail.recipes.length ? furnitureRecipesAnchor : undefined,
        ),
      );
    if (detail.recipes.length)
      sections.push({
        id: furnitureRecipesAnchor,
        title: "制作配方",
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
    classification,
    sections,
  };
}
