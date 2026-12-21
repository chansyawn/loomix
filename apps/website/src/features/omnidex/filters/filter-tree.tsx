import { m } from "@/paraglide/messages.js";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { CheckboxField } from "@/ui/components/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/ui/components/collapsible";
import type { FilterOption } from "./filter-types";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";

function subtreeContainsSelected(option: FilterOption, selected: string[]): boolean {
  return (
    selected.includes(option.value) ||
    (option.children ?? []).some((child) => subtreeContainsSelected(child, selected))
  );
}

export function FilterTreeOption({
  option,
  depth,
  selected,
  expanded,
  selectionMode = "cascade",
  onToggleValue,
  onExpandedChange,
}: {
  option: FilterOption;
  depth: number;
  selected: string[];
  expanded: ReadonlySet<string>;
  selectionMode?: "cascade" | "independent";
  onToggleValue: (value: string, checked: boolean) => void;
  onExpandedChange: (value: string, open: boolean) => void;
}) {
  const label = option.label;
  const selectable = option.selectable !== false;
  const children = option.children ?? [];
  const checked = selectable && selected.includes(option.value);
  const indeterminate =
    selectionMode === "cascade" &&
    selectable &&
    !checked &&
    children.some((child) => subtreeContainsSelected(child, selected));
  const disabled = !checked && option.disabled;
  const isOpen = children.length > 0 && expanded.has(option.value);

  return (
    <Collapsible
      render={<li className="min-w-0" />}
      open={isOpen}
      onOpenChange={(open) => onExpandedChange(option.value, open)}
    >
      <div
        className="flex min-h-9 items-center"
        style={{ paddingInlineStart: `calc(var(--spacing) * ${depth * 4})` }}
      >
        {children.length > 0 ? (
          <CollapsibleTrigger
            render={<Button iconOnly size="sm" className="focus-visible:z-1" />}
            aria-label={isOpen ? m.collapse_group({ label }) : m.expand_all({ label })}
          >
            {isOpen ? <ChevronDownIcon /> : <ChevronRightIcon />}
          </CollapsibleTrigger>
        ) : (
          <span aria-hidden="true" className="size-7 shrink-0" />
        )}
        {selectable ? (
          <CheckboxField
            inline
            className="flex-1"
            checked={checked}
            indeterminate={indeterminate}
            disabled={disabled}
            onCheckedChange={(value) => onToggleValue(option.value, value)}
          >
            <span className="min-w-0">{label}</span>
            <FilterCount count={option.count} />
          </CheckboxField>
        ) : (
          <span className="flex min-w-0 flex-1 items-center gap-2 py-1.5 ps-1 pe-2 text-sm font-medium wrap-anywhere">
            {label}
            <FilterCount count={option.count} />
          </span>
        )}
      </div>
      {children.length > 0 && (
        <CollapsibleContent>
          <ul className="mt-0.5 flex flex-col gap-0.5">
            {children.map((child) => (
              <FilterTreeOption
                key={child.value}
                option={child}
                depth={depth + 1}
                selected={selected}
                expanded={expanded}
                selectionMode={selectionMode}
                onToggleValue={onToggleValue}
                onExpandedChange={onExpandedChange}
              />
            ))}
          </ul>
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}
