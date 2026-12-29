import type { GuideTarget } from "@/features/handbook/guide-pages";
import type { OmnidexDetailDocument } from "./document";
import { clothingDetailPresentation } from "@/features/clothing/detail-presentation";
import { creaturesDetailPresentation } from "@/features/creatures/detail-presentation";
import { dishesDetailPresentation } from "@/features/dishes/detail-presentation";
import { furnitureDetailPresentation } from "@/features/furniture/detail-presentation";
import { miscellaneousDetailPresentation } from "@/features/miscellaneous/detail-presentation";
import { constructionPresentation, fruitPresentation } from "@/features/construction/detail";
import { plantsDetailPresentation } from "@/features/plants/detail-presentation";
import type { DetailField, DetailPageProps } from "@/features/wiki-pages/detail-page/detail-page";

export type OmnidexDetailPresentation = Pick<DetailPageProps, "sections" | "guides"> & {
  classification?: string | null;
  fields?: readonly DetailField[];
  sourceFields?: readonly DetailField[];
  sourceGuides?: readonly GuideTarget[];
  resultFields?: readonly DetailField[];
  relatedFields?: readonly DetailField[];
};

export function omnidexDetailPresentation({
  model,
  areaLoad,
  overview,
  hairDyeing,
  cardDetails,
  rewards,
  ingredientPrices,
  itemRelations,
}: OmnidexDetailDocument): OmnidexDetailPresentation {
  const tags = overview.detailTags;
  switch (model.category) {
    case "construction":
      if (model.detail.view === "lucaFruits") return fruitPresentation(model.detail.record);
      return constructionPresentation(model.detail.view, model.detail.decals);
    case "furniture":
      return furnitureDetailPresentation(
        model.detail,
        tags,
        cardDetails,
        rewards?.exclusive,
        areaLoad,
      );
    case "clothing":
      return clothingDetailPresentation(model.detail, hairDyeing, cardDetails);
    case "creatures":
      return creaturesDetailPresentation(model.detail);
    case "plants":
      return plantsDetailPresentation(model.detail, tags.origin, itemRelations?.felling, areaLoad);
    case "dishes":
      return dishesDetailPresentation(
        model.detail,
        tags.origin,
        cardDetails,
        ingredientPrices,
        rewards?.exclusive,
        areaLoad,
      );
    case "miscellaneous":
      return miscellaneousDetailPresentation(model.detail);
  }
}
