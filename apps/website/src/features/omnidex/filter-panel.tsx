import { m } from "@/paraglide/messages.js";
import { useId, useState, type ReactNode } from "react";
import { createNameMatcher } from "@/features/name-search/matcher";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Checkbox } from "@/ui/components/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/ui/components/field";
import { SearchInput } from "@/ui/components/search-input";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import { cn } from "@/ui/lib/utils";
import {
  filterSelectionValues,
  filterTree,
  flattenFilterOptions,
  toggleFilterSelection,
  expandedFilterTreeValues,
} from "./filter-types";
import type { FilterGroup } from "./filter-types";
import { FilterTreeOption } from "./filter-tree";
import { FilterCount, formatCount } from "@/features/wiki-pages/list-page/filter-count";

const filterSearchThreshold = 11;
export type { FilterGroup, FilterOption } from "./filter-types";

function FilterOptions<K extends string>({
  group,
  selected,
  onChange,
  controls,
  expansionOverrides,
  setExpandedValue,
}: {
  group: FilterGroup<K>;
  selected: string[];
  onChange: (values: string[]) => void;
  controls?: ReactNode;
  expansionOverrides: ReadonlyMap<string, boolean>;
  setExpandedValue: (value: string, open: boolean) => void;
}) {
  const [term, setTerm] = useState("");
  const expanded = expandedFilterTreeValues(group.options, filterSelectionValues(group, selected));
  for (const [value, open] of expansionOverrides) {
    if (open) expanded.add(value);
    else expanded.delete(value);
  }
  const id = useId();
  const searchActive = Boolean(term.trim());
  const match = createNameMatcher(term);
  const label = group.label;
  const options = !searchActive
    ? group.options
    : group.tree
      ? filterTree(group.options, match)
      : group.options.filter((option) => match(option.label));
  const selectedCount = filterSelectionValues(group, selected).length;
  const selectableCount = flattenFilterOptions(group.options).filter(
    (option) => option.selectable !== false,
  ).length;
  const description = group.description && <FieldDescription>{group.description}</FieldDescription>;

  return (
    <AccordionItem value={group.key}>
      <div className="relative flex items-center">
        <AccordionTrigger className="min-w-0 flex-1 items-center">
          <span className={cn("flex min-w-0 items-center gap-2", selectedCount > 0 && "pr-16")}>
            <span>{label}</span>
            {selectedCount > 0 && (
              <Badge variant="secondary">
                {m.selected()} {formatCount(selectedCount)}
              </Badge>
            )}
          </span>
        </AccordionTrigger>
        {selectedCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="absolute right-7"
            aria-label={m.filter_clear_group({ label })}
            onClick={() => onChange([])}
          >
            {m.clear()}
          </Button>
        )}
      </div>
      <AccordionContent>
        <FieldSet>
          <FieldLegend className="sr-only">{label}</FieldLegend>
          {controls}
          {selectableCount >= filterSearchThreshold && (
            <SearchInput
              ariaLabel={m.filter_search_label({ label })}
              placeholder={m.filter_search_text({ label })}
              value={term}
              onValueChange={setTerm}
            />
          )}
          {group.tree ? (
            <div className="flex flex-col gap-3 [&>p]:mb-0!">
              {description}
              <ul className="flex flex-col gap-0.5 pb-1">
                {options.map((option) => (
                  <FilterTreeOption
                    key={option.value}
                    option={option}
                    depth={0}
                    selected={selected}
                    expanded={expanded}
                    searchActive={searchActive}
                    selectionMode={group.selectionMode}
                    onToggleValue={(value, checked) =>
                      onChange(toggleFilterSelection(group, value, checked, selected))
                    }
                    onExpandedChange={setExpandedValue}
                  />
                ))}
              </ul>
            </div>
          ) : (
            <>
              {description}
              <FieldGroup data-slot="checkbox-group" className="grid grid-cols-2">
                {options.map((option) => {
                  const checked = selected.includes(option.value);
                  const disabled = !checked && option.disabled;
                  return (
                    <Field
                      key={option.value}
                      orientation="horizontal"
                      data-disabled={disabled || undefined}
                      className={cn("min-w-0", group.fullWidth && "col-span-2")}
                    >
                      <Checkbox
                        id={`${id}-${option.value}`}
                        checked={checked}
                        disabled={disabled}
                        onCheckedChange={(checked) =>
                          onChange(
                            toggleFilterSelection(group, option.value, checked === true, selected),
                          )
                        }
                      />
                      <FieldLabel
                        htmlFor={`${id}-${option.value}`}
                        className={cn(
                          "min-w-0 wrap-anywhere",
                          disabled ? "cursor-not-allowed" : "cursor-pointer",
                        )}
                      >
                        <span className="min-w-0">{option.label}</span>
                        <FilterCount count={option.count} />
                      </FieldLabel>
                    </Field>
                  );
                })}
              </FieldGroup>
            </>
          )}
          {options.length === 0 && (
            <p className="text-xs text-muted-foreground">{m.no_matching_options()}</p>
          )}
        </FieldSet>
      </AccordionContent>
    </AccordionItem>
  );
}

export function FilterPanel<K extends string>({
  title,
  groups,
  query,
  total,
  onFilter,
  onClear,
  renderGroupControls,
  children,
  extraCount = 0,
}: {
  title: string;
  groups: FilterGroup<K>[];
  query: Record<K, string[]>;
  total: number;
  onFilter: (key: K, values: string[]) => void;
  onClear: () => void;
  children?: ReactNode;
  extraCount?: number;
  renderGroupControls?: (group: FilterGroup<K>) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [overrides, setOverrides] = useState(() => new Map<string, boolean>());
  const [trees, setTrees] = useState(() => new Map<K, Map<string, boolean>>());
  const active = groups.filter((group) => query[group.key].length > 0);
  const expanded = groups
    .filter(
      (group) =>
        overrides.get(group.key) ?? (active.length ? active.includes(group) : group === groups[0]),
    )
    .map((group) => group.key);
  const count =
    extraCount +
    groups.reduce((sum, group) => sum + filterSelectionValues(group, query[group.key]).length, 0);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="secondary" />}>
        {m.filter()}
        {count > 0 && <Badge>{formatCount(count)}</Badge>}
      </SheetTrigger>
      <SheetContent
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        data-omnidex-filter-sheet=""
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          {children}
          <Accordion
            value={expanded}
            onValueChange={(values) => {
              const next = new Map(overrides);
              for (const { key } of groups)
                if (expanded.includes(key) !== values.includes(key))
                  next.set(key, values.includes(key));
              setOverrides(next);
            }}
            multiple
          >
            {groups.map((group) => (
              <FilterOptions
                key={group.key}
                group={group}
                expansionOverrides={trees.get(group.key) ?? new Map()}
                setExpandedValue={(value, open) =>
                  setTrees((previous) =>
                    new Map(previous).set(
                      group.key,
                      new Map(previous.get(group.key)).set(value, open),
                    ),
                  )
                }
                selected={query[group.key]}
                controls={renderGroupControls?.(group)}
                onChange={(values) => onFilter(group.key, values)}
              />
            ))}
          </Accordion>
        </div>
        <SheetFooter className="flex-row items-center justify-between">
          <Button variant="ghost" onClick={onClear}>
            {m.clear_filters()}
          </Button>
          <Button onClick={() => setOpen(false)}>
            {m.filter_view_results({ count: formatCount(total) })}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
