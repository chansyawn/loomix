import { Link } from "@tanstack/react-router";
import { useOmnidexOrigin } from "../navigation";
import { ConceptValues } from "../concept-icon";
import { unlockConditionLabel } from "./presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { CardAcquisitionHints } from "../card-acquisition-hints";
import { dishRecipeLocation } from "../entry-location";
import { Card, CardContent } from "@/ui/components/card";
import { cn } from "@/ui/lib/utils";
import type { DishesDetail } from "./detail";
import { CardPrices } from "../entry-detail/card-prices";
import type { CardPriceIndex } from "../entry-detail/card-price-data";
import { buildDishRecipeSlots } from "./recipe-presentation";
import { DishRecipeSlots } from "./recipe-slots";

export function DishRecipe({
  detail,
  prices,
}: {
  detail: Extract<DishesDetail, { kind: "item" }>;
  prices?: CardPriceIndex;
}) {
  const { record, ingredientTagSource, ingredientItemsById } = detail;
  const origin = useOmnidexOrigin();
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
  if (!record.recipeItems.length)
    return (
      <div className="grid min-w-0 gap-3">
        {requirements}
        <DishRecipeSlots key={record.id} slots={slots} prices={prices} />
      </div>
    );

  const link = { ...dishRecipeLocation(record.id), state: { omnidexOrigin: origin } };
  return (
    <div className="@container/recipes min-w-0">
      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-3 @md/recipes:grid-cols-[8.5rem_minmax(0,1fr)] @md/recipes:grid-rows-[auto_1fr] @md/recipes:gap-x-4">
        <ul className="contents @md/recipes:row-span-2 @md/recipes:grid @md/recipes:gap-4">
          {record.recipeItems.map((item) => (
            <li
              key={item.id}
              className="group/recipe-card contents @md/recipes:grid @md/recipes:gap-2"
            >
              <Link
                {...link}
                aria-label={item.name}
                className={cn(
                  "col-start-1 grid w-full rounded-md focus-visible:ring-2 focus-visible:ring-ring",
                  requirements && "@max-md/recipes:group-last/recipe-card:row-span-2",
                )}
              >
                {item.cardBackground ? (
                  <CardFaceImage
                    background={item.cardBackground}
                    image={item.image}
                    className="aspect-212/254 w-full"
                  />
                ) : (
                  <ResourceImage image={item.image} name={item.name} variant="thumbnail" />
                )}
              </Link>
              <div className="col-start-2 grid min-w-0 gap-1 text-sm wrap-anywhere @md/recipes:col-start-1 @md/recipes:text-center">
                <span className="font-medium">{item.name}</span>
                <CardAcquisitionHints hints={item.acquisitionHints} showTitle={false} />
                <CardPrices id={item.id} name={item.name} prices={prices} />
              </div>
            </li>
          ))}
        </ul>
        {requirements && <div className="col-start-2">{requirements}</div>}
        <div className="col-span-full min-w-0 @md/recipes:col-span-1 @md/recipes:col-start-2">
          <DishRecipeSlots key={record.id} slots={slots} prices={prices} />
        </div>
      </div>
    </div>
  );
}
