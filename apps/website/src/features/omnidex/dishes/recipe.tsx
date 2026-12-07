import { Link } from "@tanstack/react-router";
import { useOmnidexOrigin } from "../navigation";
import { ConceptValues } from "../concept-icon";
import { unlockConditionLabel } from "./presentation";
import { ResourceImage } from "@/features/resources/resource-image";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { CardAcquisitionHints } from "../card-acquisition-hints";
import { catalogEntryLocation, dishRecipeLocation } from "../entry-location";
import { gameplayAnchor, useGameplayAccordion } from "../entry-detail/gameplay-anchors";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Badge } from "@/ui/components/badge";
import { Card, CardContent } from "@/ui/components/card";
import { cn } from "@/ui/lib/utils";
import type { DishesDetail } from "./detail";
import { CardPrices } from "../entry-detail/card-prices";
import type { CardPriceIndex } from "../entry-detail/card-price-data";
import {
  buildDishRecipeSlots,
  type DishRecipeSlotView,
  type DishTagsSlotView,
  type RecipeConditionToken,
} from "./recipe-presentation";

function ConditionToken({ token }: { token: RecipeConditionToken }) {
  if (token.kind === "tag")
    return <Badge variant={token.resolved ? "secondary" : "ghost"}>{token.label}</Badge>;
  return (
    <span
      className={
        token.kind === "operator" ? "px-0.5 text-xs text-foreground" : "text-muted-foreground"
      }
    >
      {token.value}
    </span>
  );
}

function ConditionSummary({ slot }: { slot: DishTagsSlotView }) {
  const conditionText = slot.conditionTokens
    .map((token) => (token.kind === "tag" ? token.label : token.value))
    .join(" ");
  return (
    <span className="min-w-0 flex-1">
      <span className="sr-only">{conditionText}</span>
      <span aria-hidden="true" className="flex min-w-0 flex-wrap items-center gap-1.5">
        {slot.conditionTokens.map((token, index) => (
          <ConditionToken key={`${token.kind}-${index}`} token={token} />
        ))}
      </span>
    </span>
  );
}

function CandidateItems({ slot }: { slot: DishTagsSlotView }) {
  const matches = slot.candidates;
  if (!matches.length)
    return <p className="py-4 text-sm text-muted-foreground">暂无已收录的匹配食材</p>;

  return (
    <ul
      aria-label={`食材条件 ${slot.position} 的候选食材`}
      className="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-2 overflow-y-auto overscroll-contain rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      tabIndex={0}
    >
      {matches.map((item) => (
        <li key={item.id} className="min-w-0">
          <GameplayRelationItem
            name={item.name}
            media={item.image}
            note={item.browsable === false ? "无图鉴详情" : undefined}
            destination={item.browsable === false ? undefined : catalogEntryLocation(item)}
          />
        </li>
      ))}
    </ul>
  );
}

const slotSummaryClass = "flex min-w-0 items-center gap-2";

function DishRecipeSlots({ slots }: { slots: DishRecipeSlotView[] }) {
  const expansion = useGameplayAccordion(
    "slot",
    slots.map((slot) => slot.position),
  );
  if (slots.length === 0) return <p className="text-sm text-muted-foreground">食材条件尚未确认</p>;

  return (
    <Accordion multiple {...expansion}>
      {slots.map((slot) => {
        const anchor = gameplayAnchor("slot", slot.position);
        const label = (
          <span className="w-12 shrink-0 font-medium whitespace-nowrap">食材 {slot.position}</span>
        );
        if (slot.kind === "item")
          return (
            <div
              key={anchor}
              id={anchor}
              className={`${slotSummaryClass} min-h-12 border-x border-x-transparent px-4 py-2.5 text-sm not-last:border-b`}
            >
              {label}
              {slot.item ? (
                <GameplayRelationItem
                  variant="inline"
                  name={slot.item.name}
                  media={slot.item.image}
                  destination={
                    slot.item.browsable === false ? undefined : catalogEntryLocation(slot.item)
                  }
                />
              ) : (
                <span className="text-muted-foreground">材料未完整收录</span>
              )}
            </div>
          );
        return (
          <AccordionItem key={anchor} id={anchor} value={anchor}>
            <AccordionTrigger className="min-h-12 items-center">
              <span className={`${slotSummaryClass} flex-1 pr-2`}>
                {label}
                <ConditionSummary slot={slot} />
                <span className="shrink-0 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                  {slot.candidates.length} 项候选
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <CandidateItems slot={slot} />
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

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
        <DishRecipeSlots slots={slots} />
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
          <DishRecipeSlots slots={slots} />
        </div>
      </div>
    </div>
  );
}
