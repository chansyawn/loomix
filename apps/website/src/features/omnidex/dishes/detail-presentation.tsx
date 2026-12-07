import { ResourceImage } from "@/features/resources/resource-image";
import { SeriesImage } from "../series-image";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { collectionMembers } from "../detail-relations";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import type { DishesDetail } from "./detail";
import { DishRecipe } from "./recipe";
import { dishRecipeAnchor } from "../entry-location";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import { DishEffects } from "./effects";
import { catalogTagField, type OverviewTag } from "../entry-detail/overview-tags";
import { chanceSourceLabel, strengthText } from "./presentation";
import type { CardPriceIndex } from "../entry-detail/card-price-data";

export function dishesDetailPresentation(
  detail: DishesDetail,
  origins: readonly OverviewTag[],
  prices?: CardPriceIndex,
): CatalogDetailPresentation {
  if (detail.kind === "series") {
    const { record, items } = detail;
    return {
      image: (
        <SeriesImage
          name={record.name}
          image={record.image}
          memberIds={record.dishIds}
          items={items ?? []}
          eager
        />
      ),
      ...collectionMembers("dish", items),
    };
  }
  const { record } = detail;
  const sections: DetailSection[] = [];
  if (
    record.cookware ||
    record.difficulty ||
    record.unlockCondition ||
    record.slots.length ||
    record.recipeItems.length
  )
    sections.push({
      id: dishRecipeAnchor,
      title: "烹饪配方",
      content: <DishRecipe detail={detail} prices={prices} />,
    });
  return {
    image: <ResourceImage image={record.image} name={record.name} className="aspect-2/1" eager />,
    fields: [textField("口味", record.tastes?.join("、")), catalogTagField("星系风味", origins)],
    sourceFields: record.chanceSource
      ? [textField("概率获取条件", chanceSourceLabel(record.chanceSource))]
      : [],
    consumptionEffects: {
      title: "食用效果",
      fields: [
        textField("基础效果", strengthText(record.strength)),
        {
          kind: "content",
          label: "特殊效果",
          fullWidth: true,
          value: record.effects?.length ? <DishEffects effects={record.effects} /> : null,
        },
      ],
    },
    sections,
  };
}
