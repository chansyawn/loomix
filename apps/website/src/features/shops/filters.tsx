import { m } from "@/paraglide/messages.js";
import { ListChoiceSelect } from "@/features/wiki-pages/list-page/choice-filter";
import { ListFilterButton } from "@/features/wiki-pages/list-page/filter-button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { Skeleton } from "@/ui/components/skeleton";
import type { ShopFilterSelection, shopFilterOptions } from "./query";

const filterRow = "flex min-w-0 items-center gap-2 @max-2xl/toolbar:w-full";
const expandedRow = "flex min-w-0 items-center gap-2 @max-[59.5rem]/toolbar:hidden";

export function ShopFiltersLoading({ fields }: { fields: (keyof ShopFilterSelection)[] }) {
  if (!fields.length) return null;
  const compact = fields.includes("position");
  return (
    <>
      <div className={compact ? expandedRow : filterRow}>
        {fields.map((field) => (
          <Skeleton key={field} className="h-8 w-24" />
        ))}
      </div>
      {compact && <Skeleton className="size-8 @2xl/toolbar:w-20 @min-[59.5rem]/toolbar:hidden" />}
    </>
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
  const choices = [
    {
      key: "category",
      label: options.categoryLabel,
      allLabel: m.all_categories(),
      options: options.categories,
      counts: counts.category,
      value: selection.category,
      onChange: (category: string) => onChange({ category }),
    },
    {
      key: "quote",
      label: m.purchase_source(),
      options: options.quotes,
      counts: counts.quote,
      value: selection.quote,
      onChange: (value: string) =>
        onChange({ quote: options.quotes.find((option) => option.value === value)?.value ?? "" }),
    },
    {
      key: "position",
      label: m.shop_position(),
      options: options.positions,
      counts: counts.position,
      value: selection.position,
      onChange: (position: string) => onChange({ position }),
    },
    {
      key: "level",
      label: m.shop_level(),
      options: options.levels,
      counts: counts.level,
      value: String(selection.level ?? ""),
      onChange: (value: string) => onChange({ level: value ? Number(value) : null }),
    },
    {
      key: "wearer",
      label: m.wardrobe_wearer(),
      options: options.wearers,
      counts: counts.wearer,
      value: selection.wearer,
      onChange: (value: string) =>
        onChange({ wearer: options.wearers.find((option) => option.value === value)?.value ?? "" }),
    },
  ].filter((choice) => choice.options.length);
  if (!choices.length) return null;
  const compact = options.positions.length > 0 || options.levels.length > 0;
  return (
    <>
      <div className={compact ? expandedRow : filterRow}>
        {choices.map(({ key, ...choice }) => (
          <ListChoiceSelect key={key} {...choice} />
        ))}
      </div>
      {compact && (
        <Popover>
          <PopoverTrigger
            render={
              <ListFilterButton
                className="@min-[59.5rem]/toolbar:hidden"
                count={choices.filter((choice) => choice.value).length}
              />
            }
          />
          <PopoverContent align="end">
            <PopoverTitle className="sr-only">{m.filter()}</PopoverTitle>
            {choices.map(({ key, ...choice }) => (
              <div key={key} className="grid min-w-0 gap-1 *:data-[slot=select-trigger]:w-full">
                <span className="type-caption text-muted-foreground">{choice.label}</span>
                <ListChoiceSelect {...choice} allLabel={m.scope_all()} />
              </div>
            ))}
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
