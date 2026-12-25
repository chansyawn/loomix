import { m } from "@/paraglide/messages.js";
import {
  ListChoiceRadios,
  ListChoiceSelect,
  ListChoiceToggle,
} from "@/features/wiki-pages/list-page/choice-filter";
import { ListFilterButton } from "@/features/wiki-pages/list-page/filter-button";
import { ListFilterSheet } from "@/features/wiki-pages/list-page/filter-sheet";
import { Badge } from "@/ui/components/badge";
import { FieldLegend, FieldSet } from "@/ui/components/field";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
import styles from "./filters.module.css";
import type { ShopFilterSelection, shopFilterOptions } from "./query";

const filterRow = "flex min-w-0 items-center gap-2 @max-2xl/toolbar:w-full";

export function ShopFiltersLoading({
  fields,
  selectedCount,
}: {
  fields: (keyof ShopFilterSelection)[];
  selectedCount: number;
}) {
  if (!fields.length) return null;
  if (fields.includes("quote")) {
    return (
      <>
        <Skeleton className={cn(styles.quickSources, "h-8 w-96")} />
        <ListFilterButton count={selectedCount} disabled />
      </>
    );
  }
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
  const category = {
    label: options.categoryLabel,
    options: options.categories,
    counts: counts.category,
    value: selection.category,
    onChange: (category: string) => onChange({ category }),
  };
  if (options.wearers.length) {
    return (
      <div className={filterRow}>
        {options.categories.length > 0 && (
          <ListChoiceSelect {...category} allLabel={m.all_categories()} />
        )}
        <ListChoiceSelect
          label={m.wardrobe_wearer()}
          options={options.wearers}
          counts={counts.wearer}
          value={selection.wearer}
          onChange={(value) =>
            onChange({
              wearer: options.wearers.find((option) => option.value === value)?.value ?? "",
            })
          }
        />
      </div>
    );
  }
  if (!options.quotes.length && !options.categories.length) return null;
  const activeSource = options.quotes.find((option) => option.value === selection.quote);
  const source = {
    label: m.purchase_source(),
    options: options.quotes,
    counts: counts.quote,
    value: selection.quote,
    onChange: (value: string) =>
      onChange({ quote: options.quotes.find((option) => option.value === value)?.value ?? "" }),
  };
  return (
    <>
      {options.quotes.length > 0 && (
        <div className={cn(styles.quickSources, "-my-1")}>
          <ListChoiceToggle {...source} showCounts={false} />
        </div>
      )}
      <ListFilterSheet
        title={
          <>
            {m.filter()}{" "}
            {activeSource && (
              <Badge className={cn(styles.quickSources, "ms-2")}>{activeSource.label}</Badge>
            )}
          </>
        }
        total={total}
        selectedCount={selectedCount}
        onClear={onClear}
      >
        <div className="flex flex-col gap-6">
          {options.quotes.length > 0 && (
            <div className={styles.panelSources}>
              <ListChoiceRadios {...source} />
            </div>
          )}
          {options.levels.length > 0 && (
            <FieldSet>
              <FieldLegend variant="label" className="mb-1">
                {m.shop_level()}
              </FieldLegend>
              <ListChoiceToggle
                label={m.shop_level()}
                options={options.levels}
                counts={counts.level}
                showCounts={false}
                value={String(selection.level ?? "")}
                onChange={(value) => onChange({ level: value ? Number(value) : null })}
              />
            </FieldSet>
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
          {options.categories.length > 0 && <ListChoiceRadios {...category} />}
        </div>
      </ListFilterSheet>
    </>
  );
}
