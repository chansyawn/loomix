import type { DetailField, DetailSection } from "@/features/detail-page/detail-page";
import { collectionMembers } from "../omnidex/detail-relations";
import type { CatalogDetailPresentation } from "../omnidex/catalog-detail-presentation";
import { ResourceImage } from "@/ui/resource-image";
import type { FurnitureDetail } from "./detail";
import { FurnitureRecipes } from "./recipes";
import { quantityField, textField } from "../detail-page/field-model";
import { catalogTagField, type OverviewTag } from "../omnidex/overview-tags";
import { furnitureRecipesAnchor } from "../omnidex/entry-location";

export function furnitureDetailPresentation(
  detail: FurnitureDetail,
  tags: { furnitureType: readonly OverviewTag[]; furnitureSize: readonly OverviewTag[] },
): CatalogDetailPresentation {
  const { record } = detail;
  const fields: DetailField[] = [];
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
    fields.push(
      tags.furnitureType.length
        ? catalogTagField("家具类型", tags.furnitureType)
        : textField(
            "家具类型",
            detail.record.furnitureCategory === detail.record.category
              ? null
              : detail.record.furnitureCategory,
          ),
      tags.furnitureSize.length
        ? catalogTagField("占地尺寸", tags.furnitureSize)
        : quantityField("占地尺寸", detail.record.size),
    );
    if (detail.recipes.length)
      sections.push({
        id: furnitureRecipesAnchor,
        title: "制作配方",
        content: <FurnitureRecipes recipes={detail.recipes} productName={record.name} />,
      });
  }
  return {
    image: (
      <ResourceImage
        image={record.image}
        name={record.name}
        fit={detail.kind === "set" ? "cover" : "contain"}
        inset={detail.kind === "set" ? "none" : "lg"}
        className={detail.kind === "set" ? "aspect-2/1" : undefined}
        eager
      />
    ),
    fields,
    classification,
    sections,
  };
}
