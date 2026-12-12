import { m } from "@/paraglide/messages.js";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import type { ShopFilterSelection, shopFilterOptions } from "./query";

export function ShopFilters({
  options,
  selection,
  onChange,
}: {
  options: ReturnType<typeof shopFilterOptions>;
  selection: ShopFilterSelection;
  onChange: (filters: Partial<ShopFilterSelection>) => void;
}) {
  const categories = [{ value: "", label: m.all_categories() } as const, ...options.categories];
  return (
    <>
      {options.categories.length > 0 && (
        <Select
          items={categories}
          value={selection.category}
          onValueChange={(category) => {
            if (category !== null) onChange({ category });
          }}
        >
          <SelectTrigger aria-label={options.categoryLabel}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {categories.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      {options.quotes.length > 0 && (
        <ListChoiceFilter
          label={m.price_type()}
          allLabel={m.scope_all()}
          options={options.quotes}
          value={selection.quote}
          onChange={(value) => {
            const selected = options.quotes.find((option) => option.value === value);
            onChange({ quote: selected?.value ?? "" });
          }}
        />
      )}
      {options.wearers.length > 0 && (
        <ListChoiceFilter
          label={m.wardrobe_wearer()}
          allLabel={m.scope_all()}
          options={options.wearers}
          value={selection.wearer}
          onChange={(value) => {
            const selected = options.wearers.find((option) => option.value === value);
            onChange({ wearer: selected?.value ?? "" });
          }}
        />
      )}
    </>
  );
}
