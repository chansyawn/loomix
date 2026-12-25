import { CandidateList, CandidatePanel } from "@/features/wiki-pages/detail-page/candidate-list";
import { m } from "@/paraglide/messages.js";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { CompactSellValue, MissingPrice } from "@/features/shops/price-values";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Badge } from "@/ui/components/badge";
import type { RecipeIngredient as IngredientSummary } from "./detail";
import type { IngredientSellPrices } from "./ingredient-prices";
import { useGameplayAccordion } from "@/features/omnidex/entry-detail/gameplay-anchors";
import { gameplayAnchor, omnidexEntryLocation } from "@/features/omnidex/entry-location";
import {
  recipeCandidateQuery,
  recipeCandidateSort,
  type DishRecipeSlotView,
  type DishTagsSlotView,
  type RecipeConditionToken,
} from "./recipe-presentation";

const slotSummaryClass = "flex min-w-0 items-center gap-2";

function ConditionToken({ token }: { token: RecipeConditionToken }) {
  if (token.kind === "tag")
    return token.resolved ? (
      <Badge>{token.label}</Badge>
    ) : (
      <span className="type-caption text-muted-foreground">{token.label}</span>
    );
  return (
    <span
      className={
        token.kind === "operator" ? "px-0.5 type-caption text-foreground" : "text-muted-foreground"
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

function RecipeIngredient({
  item,
  prices,
  inline,
}: {
  item: IngredientSummary;
  prices?: IngredientSellPrices;
  inline?: boolean;
}) {
  const quote = prices?.byItem[item.id];
  const currency = quote && prices?.currencies[quote.currencyIndex];
  return (
    <GameplayRelationItem
      layout={inline ? "inline" : "row"}
      itemId={item.id}
      name={item.name}
      media={item.image}
      rarity={item.rarity}
      destination={item.browsable === false ? undefined : omnidexEntryLocation(item)}
      trailing={
        <span className="type-caption text-muted-foreground">
          {prices && quote && currency ? (
            <CompactSellValue price={quote.price} currency={currency} shopName={prices.shop.name} />
          ) : (
            <MissingPrice label={m.no_sell_price()} />
          )}
        </span>
      }
    />
  );
}

export function DishRecipeSlots({
  slots,
  prices,
}: {
  slots: DishRecipeSlotView[];
  prices?: IngredientSellPrices;
}) {
  const [keyword, setKeyword] = useReadingState("keyword", "");
  const [sort, setSort] = useReadingState("sort", "original");
  const searching = keyword.trim() !== "";
  const query = recipeCandidateQuery(keyword, sort, (id) => prices?.byItem[id]?.price);
  const matchesByPosition = new Map(
    slots.flatMap((slot) =>
      slot.kind === "tags" ? [[slot.position, query(slot.candidates)] as const] : [],
    ),
  );
  const expansion = useGameplayAccordion(
    "slot",
    slots.map((slot) => slot.position),
    keyword,
    matchesByPosition,
  );
  if (!slots.length)
    return <p className="type-body text-muted-foreground">{m.unconfirmed_ingredients()}</p>;
  const hasCandidates = slots.some((slot) => slot.kind === "tags" && slot.candidates.length > 0);
  const matchCount = Array.from(matchesByPosition.values()).reduce(
    (count, items) => count + items.length,
    0,
  );

  return (
    <CandidatePanel
      label={hasCandidates ? m.recipe_candidate_search() : undefined}
      keyword={keyword}
      onKeywordChange={setKeyword}
      emptyMessage={
        searching && !matchCount && !expansion.value.length ? m.no_ingredient_matches() : undefined
      }
      sort={{
        label: m.recipe_candidate_sort(),
        value: sort,
        options: recipeCandidateSort.options(),
        onChange: setSort,
      }}
    >
      <span role="status" className="sr-only">
        {searching && matchCount > 0 && m.ingredient_results({ count: matchCount })}
      </span>
      <Accordion multiple {...expansion}>
        {slots.map((slot) => {
          const anchor = gameplayAnchor("slot", slot.position);
          const rowProps = { id: anchor, "data-anchor-highlight": "" };
          const label = (
            <span className="w-1/4 min-w-16 shrink-0 wrap-anywhere @sm:w-20">
              <AccordionTitle>
                {m.ingredients()} {slot.position}
              </AccordionTitle>
            </span>
          );
          if (slot.kind === "item")
            return (
              <div
                key={anchor}
                {...rowProps}
                className={`${slotSummaryClass} min-h-12 py-2 type-body`}
              >
                {label}
                {slot.item ? (
                  <RecipeIngredient item={slot.item} prices={prices} inline />
                ) : (
                  <span className="text-muted-foreground">{m.materials_incomplete()}</span>
                )}
              </div>
            );
          const matches = matchesByPosition.get(slot.position) ?? [];
          if (slot.candidates.length === 1 && !searching)
            return (
              <div
                key={anchor}
                {...rowProps}
                className="flex flex-wrap items-center gap-2 py-2 type-body"
              >
                {label}
                <ConditionSummary slot={slot} />
                <RecipeIngredient item={slot.candidates[0]} prices={prices} inline />
              </div>
            );
          return (
            <AccordionItem key={anchor} value={anchor}>
              <div {...rowProps}>
                <AccordionTrigger className="min-h-12">
                  {label}
                  <ConditionSummary slot={slot} />
                  <span className="shrink-0 type-caption whitespace-nowrap text-muted-foreground tabular-nums">
                    {searching && `${matches.length} / `}
                    {slot.candidates.length}
                  </span>
                </AccordionTrigger>
              </div>
              <AccordionContent>
                <CandidateList
                  anchor={anchor}
                  label={m.ingredient_candidates({ position: slot.position })}
                  items={matches}
                  searching={searching}
                  priced
                  empty={slot.candidates.length ? m.no_ingredient_matches() : m.no_ingredients()}
                  renderItem={(item) => <RecipeIngredient item={item} prices={prices} />}
                />
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </CandidatePanel>
  );
}
