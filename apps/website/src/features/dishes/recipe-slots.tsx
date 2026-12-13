import { Link } from "@tanstack/react-router";
import { textLinkClass } from "../entry-relations/links";
import { m } from "@/paraglide/messages.js";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { shopLocation } from "@/features/shops/location";
import { CompactSellValue, MissingPrice } from "@/features/shops/price-values";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Badge } from "@/ui/components/badge";
import { SearchInput } from "@/ui/components/search-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import type { RecipeIngredient as IngredientSummary } from "./detail";
import type { IngredientSellPrices } from "./ingredient-prices";
import { useGameplayAccordion } from "@/features/omnidex/entry-detail/gameplay-anchors";
import { gameplayAnchor, omnidexEntryLocation } from "@/features/omnidex/entry-location";
import {
  recipeCandidateQuery,
  recipeCandidateSortOptions,
  type DishRecipeSlotView,
  type DishTagsSlotView,
  type RecipeCandidateSort,
  type RecipeConditionToken,
} from "./recipe-presentation";

const slotSummaryClass = "flex min-w-0 items-center gap-2";

function ConditionToken({ token }: { token: RecipeConditionToken }) {
  if (token.kind === "tag")
    return <Badge variant={token.resolved ? "outline" : "ghost"}>{token.label}</Badge>;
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
      variant={inline ? "inline" : "default"}
      name={item.name}
      media={item.image}
      rarity={item.rarity}
      destination={item.browsable === false ? undefined : omnidexEntryLocation(item)}
      trailing={
        <span className="text-xs text-muted-foreground">
          {prices && quote && currency ? (
            <CompactSellValue price={quote.price} currency={currency} />
          ) : (
            <MissingPrice label={m.no_sell_price()} />
          )}
        </span>
      }
    />
  );
}

function CandidateItems({
  slot,
  matches,
  prices,
}: {
  slot: DishTagsSlotView;
  matches: readonly IngredientSummary[];
  prices?: IngredientSellPrices;
}) {
  if (!matches.length)
    return (
      <p className="py-4 text-sm text-muted-foreground">
        {slot.candidates.length ? m.no_ingredient_matches() : m.no_ingredients()}
      </p>
    );

  return (
    <ul
      aria-label={m.ingredient_candidates({ position: slot.position })}
      className="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-2 overflow-y-auto overscroll-contain rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      tabIndex={0}
    >
      {matches.map((item) => (
        <li key={item.id} className="min-w-0">
          <RecipeIngredient item={item} prices={prices} />
        </li>
      ))}
    </ul>
  );
}

export function DishRecipeSlots({
  slots,
  prices,
}: {
  slots: DishRecipeSlotView[];
  prices?: IngredientSellPrices;
}) {
  const sortOptions = (Object.keys(recipeCandidateSortOptions) as RecipeCandidateSort[]).map(
    (value) => ({ value, label: recipeCandidateSortOptions[value]() }),
  );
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
    return <p className="text-sm text-muted-foreground">{m.unconfirmed_ingredients()}</p>;
  const hasCandidates = slots.some((slot) => slot.kind === "tags" && slot.candidates.length > 0);
  const matchCount = Array.from(matchesByPosition.values()).reduce(
    (count, items) => count + items.length,
    0,
  );

  return (
    <div className="grid min-w-0 gap-2">
      {prices && (
        <div className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
          {m.sell_price()}{" "}
          <Link {...shopLocation(prices.shop.id)} className={textLinkClass}>
            {prices.shop.name}
          </Link>
        </div>
      )}
      {hasCandidates && (
        <div className="@container/ingredient-tools p-1">
          <div className="grid items-center gap-2 @min-[20rem]/ingredient-tools:grid-cols-[minmax(0,1fr)_10.25rem]">
            <SearchInput
              ariaLabel={m.recipe_candidate_search()}
              placeholder={m.recipe_candidate_search()}
              value={keyword}
              onValueChange={setKeyword}
            />
            <Select
              items={sortOptions}
              value={sort}
              onValueChange={(next) => {
                if (next !== null) setSort(next);
              }}
            >
              <SelectTrigger aria-label={m.recipe_candidate_sort()} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {sortOptions.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <span role="status" className="sr-only">
            {searching && m.ingredient_results({ count: matchCount })}
          </span>
        </div>
      )}
      <Accordion multiple {...expansion}>
        {slots.map((slot) => {
          const anchor = gameplayAnchor("slot", slot.position);
          const label = (
            <span className="w-12 shrink-0 font-medium whitespace-nowrap">
              {m.ingredients()} {slot.position}
            </span>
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
                id={anchor}
                className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm not-last:border-b"
              >
                {label}
                <ConditionSummary slot={slot} />
                <RecipeIngredient item={slot.candidates[0]} prices={prices} inline />
              </div>
            );
          return (
            <AccordionItem key={anchor} id={anchor} value={anchor}>
              <AccordionTrigger className="min-h-12 items-center">
                <span className={`${slotSummaryClass} flex-1 pr-2`}>
                  {label}
                  <ConditionSummary slot={slot} />
                  <span className="shrink-0 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                    {searching && `${matches.length} / `}
                    {slot.candidates.length}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <CandidateItems slot={slot} matches={matches} prices={prices} />
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
