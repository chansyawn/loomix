import { m } from "@/paraglide/messages.js";
import { ListChoiceRadios } from "@/features/wiki-pages/list-page/choice-filter";
import { ListFilterSheet } from "@/features/wiki-pages/list-page/filter-sheet";
import {
  selectedShopQuote,
  shopQuoteChange,
  type ShopFilterSelection,
  type shopFilterOptions,
} from "./query";

export function ShopFilters({
  options,
  counts,
  selection,
  total,
  selectedCount,
  onChange,
  onClear,
}: {
  options: ReturnType<typeof shopFilterOptions>;
  counts: Record<keyof ShopFilterSelection, ReadonlyMap<string, number>>;
  selection: ShopFilterSelection;
  total: number;
  selectedCount: number;
  onChange: (filters: Partial<ShopFilterSelection>) => void;
  onClear: () => void;
}) {
  if (!options.quotes.length && !options.categories.length && !options.wearers.length) return null;
  const quote = selectedShopQuote(selection);
  return (
    <ListFilterSheet
      title={m.filter()}
      total={total}
      selectedCount={selectedCount}
      onClear={onClear}
    >
      <div className="flex flex-col gap-6">
        {options.quotes.length > 0 && (
          <ListChoiceRadios
            label={m.shop_scope()}
            columns={1}
            options={options.quotes}
            counts={counts.quote}
            value={quote}
            onChange={(value) => onChange(shopQuoteChange(value))}
            onReselect={quote !== selection.quote ? () => onChange({ quote }) : undefined}
          />
        )}
        {options.positions.length > 0 && (
          <ListChoiceRadios
            label={m.shop_position()}
            options={options.positions}
            counts={counts.position}
            value={selection.position}
            onChange={(position) => onChange({ position })}
          />
        )}
        {options.wearers.length > 0 && (
          <ListChoiceRadios
            label={m.wardrobe_wearer()}
            options={options.wearers}
            counts={counts.wearer}
            value={selection.wearer}
            onChange={(wearer) => onChange({ wearer })}
          />
        )}
        {options.categories.length > 0 && (
          <ListChoiceRadios
            label={options.categoryLabel}
            allLabel={m.all_categories()}
            options={options.categories}
            counts={counts.category}
            value={selection.category}
            onChange={(category) => onChange({ category })}
          />
        )}
      </div>
    </ListFilterSheet>
  );
}
