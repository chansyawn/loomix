import { m } from "@/paraglide/messages.js";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { collectionMembers } from "@/features/omnidex/entry-detail/relation-fields";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import type { DishesDetail } from "./detail";
import { guidePages } from "@/features/handbook/guide-pages";
import { DishRecipe } from "./recipe";
import { dishRecipeAnchor } from "@/features/omnidex/entry-location";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import { DishEffects } from "./effects";
import { omnidexTagField, type OverviewTag } from "@/features/omnidex/entry-detail/overview-tags";
import { chanceSourceLabel, strengthText, formatTastes } from "./presentation";
import type { CardDetailsIndex } from "@/features/omnidex/entry-detail/card-data";
import type { IngredientSellPrices } from "./ingredient-prices";
import { omnidexCardsSection } from "@/features/omnidex/cards/detail-section";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { areaLoadFields } from "@/features/omnidex/entry-detail/area-load";
import type { AreaLoadDetail } from "@/features/omnidex/entry-detail/document";

export function dishesDetailPresentation(
  detail: DishesDetail,
  origins: readonly OverviewTag[],
  cards?: CardDetailsIndex,
  ingredientPrices?: IngredientSellPrices,
  exclusive?: RewardRelations["exclusive"],
  areaLoad?: AreaLoadDetail,
): OmnidexDetailPresentation {
  if (detail.kind === "series") return collectionMembers("dish", detail.items);
  const { record } = detail;
  const sections: DetailSection[] = [];
  const hasRecipe = Boolean(
    record.cookware || record.difficulty || record.unlockCondition || record.slots.length,
  );
  if (hasRecipe)
    sections.push({
      id: dishRecipeAnchor,
      title: m.cooking_recipe(),
      guides: record.slots.length
        ? [guidePages.cookbook, guidePages.proficiency, guidePages.dishQuality]
        : undefined,
      content: <DishRecipe detail={detail} prices={ingredientPrices} />,
    });
  if (record.recipeItems.length)
    sections.push(omnidexCardsSection("cookingRecipeItem", record.recipeItems, cards, exclusive));
  return {
    guides: record.effects?.length ? [guidePages.dishEffects] : undefined,
    fields: [
      textField(m.label_taste(), formatTastes(record.tastes)),
      omnidexTagField(m.label_galactic_flavor(), origins),
      ...areaLoadFields(areaLoad),
    ],
    sourceFields: record.chanceSource
      ? [textField(m.chance_conditions(), chanceSourceLabel(record.chanceSource))]
      : [],
    resultFields: [
      textField(m.base_effect(), strengthText(record.strength)),
      {
        kind: "content",
        label: m.special_effects(),
        wide: true,
        value: record.effects?.length ? <DishEffects effects={record.effects} /> : null,
      },
    ],
    sections,
  };
}
