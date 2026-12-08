import { ConceptValues } from "../concept-icon";
import { unlockConditionLabel } from "./presentation";
import { Card, CardContent } from "@/ui/components/card";
import type { DishesDetail } from "./detail";
import type { IngredientRecycleIndex } from "../entry-detail/card-data";
import { buildDishRecipeSlots } from "./recipe-presentation";
import { DishRecipeSlots } from "./recipe-slots";

export function DishRecipe({
  detail,
  prices,
}: {
  detail: Extract<DishesDetail, { kind: "item" }>;
  prices?: IngredientRecycleIndex;
}) {
  const { record, ingredientTagSource, ingredientItemsById } = detail;
  const slots = buildDishRecipeSlots(record.slots, ingredientTagSource.byId, ingredientItemsById);
  const requirements = (record.cookware || record.difficulty || record.unlockCondition) && (
    <Card size="sm">
      <CardContent>
        <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-2 text-sm/6">
          {[
            { label: "炊具", value: record.cookware, icon: record.cookwareIcon },
            { label: "难度", value: record.difficulty, icon: record.difficultyIcon },
          ].map(
            ({ label, value, icon }) =>
              value && (
                <div key={label} className="flex items-baseline gap-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>
                    <ConceptValues values={[{ label: value, icon }]} />
                  </dd>
                </div>
              ),
          )}
          {record.unlockCondition && (
            <div className="flex min-w-0 items-baseline gap-2">
              <dt className="shrink-0 text-muted-foreground">解锁条件</dt>
              <dd>{unlockConditionLabel(record.unlockCondition)}</dd>
            </div>
          )}
        </dl>
      </CardContent>
    </Card>
  );
  return (
    <div className="grid min-w-0 gap-3">
      {requirements}
      <DishRecipeSlots key={record.id} slots={slots} prices={prices} />
    </div>
  );
}
