import { m } from "@/paraglide/messages.js";
import { conceptField } from "@/features/omnidex/display/concept-icon";
import { unlockConditionLabel } from "./presentation";
import { DetailFieldList } from "@/features/wiki-pages/detail-page/detail-field-list";
import { textField, type DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { DishesDetail } from "./detail";
import type { IngredientSellPrices } from "./ingredient-prices";
import { buildDishRecipeSlots } from "./recipe-presentation";
import { DishRecipeSlots } from "./recipe-slots";

export function DishRecipe({
  detail,
  prices,
}: {
  detail: Extract<DishesDetail, { kind: "item" }>;
  prices?: IngredientSellPrices;
}) {
  const { record, recipeTags, ingredientItemsById } = detail;
  const slots = buildDishRecipeSlots(record.slots, recipeTags, ingredientItemsById);
  const fields: DetailField[] = [];
  if (record.cookware)
    fields.push(
      conceptField(m.cookware(), [
        { label: record.cookware.label, icon: record.cookwareIcon ?? null },
      ]),
    );
  if (record.difficulty)
    fields.push(
      conceptField(m.difficulty(), [
        { label: record.difficulty.label, icon: record.difficultyIcon ?? null },
      ]),
    );
  if (record.unlockCondition)
    fields.push({
      ...textField(m.unlock_conditions(), unlockConditionLabel(record.unlockCondition)),
      wide: true,
    });
  return (
    <div className="grid min-w-0 gap-3">
      {fields.length > 0 && <DetailFieldList fields={fields} />}
      {slots.length > 0 && <DishRecipeSlots key={record.id} slots={slots} prices={prices} />}
    </div>
  );
}
