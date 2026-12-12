import { m } from "@/paraglide/messages.js";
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
import { chanceSourceLabel, strengthText, formatTastes } from "./presentation";
import type { CardDetailsIndex } from "../entry-detail/card-data";
import type { IngredientRecyclePrices } from "./ingredient-prices";
import { catalogCardsSection } from "../cards/detail-section";

export function dishesDetailPresentation(
  detail: DishesDetail,
  origins: readonly OverviewTag[],
  cards?: CardDetailsIndex,
  ingredientPrices?: IngredientRecyclePrices,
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
  const hasRecipe = Boolean(
    record.cookware || record.difficulty || record.unlockCondition || record.slots.length,
  );
  if (record.recipeItems.length)
    sections.push(catalogCardsSection("cookingRecipeItem", record.recipeItems, cards));
  if (hasRecipe)
    sections.push({
      id: dishRecipeAnchor,
      title: m.cooking_recipe(),
      content: <DishRecipe detail={detail} prices={ingredientPrices} />,
    });
  return {
    image: <ResourceImage image={record.image} alt={record.name} className="aspect-2/1" eager />,
    fields: [
      textField(m.label_taste(), formatTastes(record.tastes)),
      catalogTagField(m.label_galactic_flavor(), origins),
    ],
    sourceFields: record.chanceSource
      ? [textField(m.chance_conditions(), chanceSourceLabel(record.chanceSource))]
      : [],
    consumptionEffects: {
      title: m.food_effects(),
      fields: [
        textField(m.base_effect(), strengthText(record.strength)),
        {
          kind: "content",
          label: m.special_effects(),
          fullWidth: true,
          value: record.effects?.length ? <DishEffects effects={record.effects} /> : null,
        },
      ],
    },
    sections,
  };
}
