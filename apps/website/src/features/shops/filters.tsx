import { m } from "@/paraglide/messages.js";
import { ListChoiceSelect } from "@/features/wiki-pages/list-page/choice-filter";
import { Skeleton } from "@/ui/components/skeleton";
import type { ShopFilterSelection, shopFilterOptions } from "./query";

const filterRow = "flex min-w-0 items-center gap-2 @max-2xl/toolbar:w-full";

export function ShopFiltersLoading({ fields }: { fields: (keyof ShopFilterSelection)[] }) {
  if (!fields.length) return null;
  return (
    <div className={filterRow}>
      {fields.map((field) => (
        <Skeleton key={field} className="h-8 w-24" />
      ))}
    </div>
  );
}

export function ShopFilters({
  options,
  counts,
  selection,
  onChange,
}: {
  options: ReturnType<typeof shopFilterOptions>;
  counts: Record<keyof ShopFilterSelection, ReadonlyMap<string, number>>;
  selection: ShopFilterSelection;
  onChange: (filters: Partial<ShopFilterSelection>) => void;
}) {
  if (!options.categories.length && !options.quotes.length && !options.wearers.length) return null;
  return (
    <div className={filterRow}>
      {options.categories.length > 0 && (
        <ListChoiceSelect
          label={options.categoryLabel}
          allLabel={m.all_categories()}
          options={options.categories}
          counts={counts.category}
          value={selection.category}
          onChange={(category) => onChange({ category })}
        />
      )}
      {options.quotes.length > 0 && (
        <ListChoiceSelect
          label={m.price_type()}
          options={options.quotes}
          counts={counts.quote}
          value={selection.quote}
          onChange={(value) => {
            const selected = options.quotes.find((option) => option.value === value);
            onChange({ quote: selected?.value ?? "" });
          }}
        />
      )}
      {options.wearers.length > 0 && (
        <ListChoiceSelect
          label={m.wardrobe_wearer()}
          options={options.wearers}
          counts={counts.wearer}
          value={selection.wearer}
          onChange={(value) => {
            const selected = options.wearers.find((option) => option.value === value);
            onChange({ wearer: selected?.value ?? "" });
          }}
        />
      )}
    </div>
  );
}
