import { m } from "@/paraglide/messages.js";
import { FunnelXIcon, XIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { createNameMatcher } from "@/features/name-search/matcher";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { CheckboxField } from "@/ui/components/checkbox";
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from "@/ui/components/field";
import { SearchInput } from "@/features/name-search/search-input";
import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import {
  filterSelectionValues,
  filterTree,
  flattenFilterOptions,
  toggleFilterSelection,
  expandedFilterTreeValues,
} from "./filter-types";
import type { FilterGroup } from "./filter-types";
import { FilterTreeOption } from "./filter-tree";
import { missing } from "./search-fields";
import { RarityDot } from "../display/rarity";
import { FilterCount, formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { ListFilterButton } from "@/features/wiki-pages/list-page/filter-button";

const filterSearchThreshold = 11;
export type { FilterGroup, FilterOption } from "./filter-types";

function FilterOptions<K extends string>({
  group,
  selected,
  onChange,
  controls,
}: {
  group: FilterGroup<K>;
  selected: string[];
  onChange: (values: string[]) => void;
  controls?: ReactNode;
}) {
  const [term, setTerm] = useState("");
  const values = filterSelectionValues(group, selected);
  const [expanded, setExpanded] = useState(() => expandedFilterTreeValues(group.options, values));
  const [searchExpanded, setSearchExpanded] = useState(() => new Set<string>());
  const trigger = useRef<HTMLButtonElement>(null);
  const searchActive = Boolean(term.trim());
  const match = createNameMatcher(term);
  const label = group.label;
  const options = !searchActive
    ? group.options
    : group.tree
      ? filterTree(group.options, match)
      : group.options.filter((option) => match(option.label));
  const selectedCount = values.length;
  const allOptions = group.tree ? flattenFilterOptions(group.options) : group.options;
  const selectableCount = allOptions.filter((option) => option.selectable !== false).length;
  const clearLabel = m.filter_clear_group({ label });
  const searchOptions = (value: string) => {
    setTerm(value);
    if (group.tree && value.trim())
      setSearchExpanded(
        new Set(
          allOptions.filter((option) => option.children?.length).map((option) => option.value),
        ),
      );
  };
  const toggleOption = (value: string, checked: boolean) =>
    onChange(toggleFilterSelection(group, value, checked, selected));
  const toggleBranch = (value: string, open: boolean) => {
    const update = searchActive ? setSearchExpanded : setExpanded;
    update((previous) => {
      const next = new Set(previous);
      if (open) next.add(value);
      else next.delete(value);
      return next;
    });
  };

  return (
    <AccordionItem value={group.key}>
      <AccordionTrigger
        ref={trigger}
        action={
          selectedCount > 0 && (
            <Badge
              render={<button type="button" />}
              variant="primary"
              title={clearLabel}
              aria-label={clearLabel}
              onClick={() => {
                trigger.current?.focus({ preventScroll: true });
                onChange([]);
              }}
            >
              {formatCount(selectedCount)}
              <XIcon aria-hidden="true" data-icon="inline-end" />
            </Badge>
          )
        }
      >
        <AccordionTitle>{label}</AccordionTitle>
        {selectedCount > 0 && (
          <span className="sr-only">
            {m.selected()} {formatCount(selectedCount)}
          </span>
        )}
      </AccordionTrigger>
      <AccordionContent>
        <FieldSet>
          <FieldLegend className="sr-only">{label}</FieldLegend>
          {controls}
          {selectableCount >= filterSearchThreshold && (
            <SearchInput
              ariaLabel={m.filter_search_label({ label })}
              placeholder={m.list_search_placeholder()}
              value={term}
              onValueChange={searchOptions}
            />
          )}
          {group.description && <FieldDescription>{group.description}</FieldDescription>}
          {options.length === 0 ? (
            <p className="type-caption text-muted-foreground">{m.no_matching_options()}</p>
          ) : group.tree ? (
            <ul className="-mx-2 flex flex-col gap-0.5">
              {options.map((option) => (
                <FilterTreeOption
                  key={option.value}
                  option={option}
                  depth={0}
                  selected={selected}
                  expanded={searchActive ? searchExpanded : expanded}
                  selectionMode={group.selectionMode}
                  onToggleValue={toggleOption}
                  onExpandedChange={toggleBranch}
                />
              ))}
            </ul>
          ) : (
            <FieldGroup
              data-slot="checkbox-group"
              className="grid grid-cols-1 @sm/filter:grid-cols-2"
            >
              {options.map((option) => {
                const checked = selected.includes(option.value);
                return (
                  <CheckboxField
                    key={option.value}
                    className={group.fullWidth ? "col-span-full" : undefined}
                    checked={checked}
                    disabled={!checked && option.disabled}
                    onCheckedChange={(value) => toggleOption(option.value, value)}
                  >
                    {group.key === "rarities" && (
                      <RarityDot rarity={option.value === missing ? null : Number(option.value)} />
                    )}
                    <span className="min-w-0">{option.label}</span>
                    <FilterCount count={option.count} />
                  </CheckboxField>
                );
              })}
            </FieldGroup>
          )}
        </FieldSet>
      </AccordionContent>
    </AccordionItem>
  );
}

function FilterAccordion({ initial, children }: { initial: string[]; children: ReactNode }) {
  // 每次打开时根据已选条件展开，面板内勾选或清除条件时保留手动展开状态。
  const [defaultValue] = useState(initial);
  return (
    <Accordion multiple defaultValue={defaultValue}>
      {children}
    </Accordion>
  );
}

export function FilterPanel<K extends string>({
  title,
  groups,
  query,
  total,
  selectedCount,
  onFilter,
  onClear,
  renderGroupControls,
  children,
}: {
  title: string;
  groups: FilterGroup<K>[];
  query: Record<K, string[]>;
  total: number;
  selectedCount: number;
  onFilter: (key: K, values: string[]) => void;
  onClear: () => void;
  children?: ReactNode;
  renderGroupControls?: (group: FilterGroup<K>) => ReactNode;
}) {
  const active = groups.filter((group) => query[group.key].length > 0);
  const initialGroups = active.length ? active : groups.slice(0, 1);
  return (
    <Sheet>
      <SheetTrigger render={<ListFilterButton count={selectedCount} />} />
      <SheetContent className="@container/filter w-[calc(100%-(--spacing(1.5)))] max-w-md **:data-[slot=filter-count]:min-w-[4.5ch]">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <SheetBody className="scrollbar-gutter-stable">
          {children}
          <FilterAccordion initial={initialGroups.map((group) => group.key)}>
            {groups.map((group) => (
              <FilterOptions
                key={group.key}
                group={group}
                selected={query[group.key]}
                controls={renderGroupControls?.(group)}
                onChange={(values) => onFilter(group.key, values)}
              />
            ))}
          </FilterAccordion>
        </SheetBody>
        <SheetFooter className="flex-row items-center">
          <Button
            aria-label={m.clear_filters()}
            title={m.clear_filters()}
            disabled={!selectedCount}
            onClick={onClear}
          >
            <FunnelXIcon className="@sm/filter:hidden" aria-hidden="true" />
            <span className="@max-sm/filter:hidden">{m.clear()}</span>
          </Button>
          <SheetClose render={<Button variant="primary" className="ms-auto" />}>
            <span className="tabular-nums">
              {m.filter_view_results({ count: formatCount(total) })}
            </span>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
