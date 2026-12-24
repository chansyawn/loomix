import { useRef, type ReactNode } from "react";
import { ExpandButton, relationPreviewCount } from "./expand-button";
import { useReadingState } from "./reading-state";
import { relationGrid } from "@/features/entry-relations/grid";
import { SearchInput } from "@/features/name-search/search-input";
import { SortControl, type SortControlProps } from "../list-page/sort-control";
import { DetailBlock } from "./detail-block";

export function CandidatePanel({
  label,
  keyword,
  onKeywordChange,
  sort,
  emptyMessage,
  children,
}: {
  label?: string;
  keyword: string;
  onKeywordChange: (keyword: string) => void;
  sort?: SortControlProps & { label: string };
  emptyMessage?: string;
  children: ReactNode;
}) {
  if (!label) return children;
  return (
    <DetailBlock
      actions={(scrollToHeading) => (
        <div className="@container/toolbar flex w-full min-w-0 items-center gap-2">
          <SearchInput
            className="min-w-0 flex-1"
            ariaLabel={label}
            placeholder={label}
            value={keyword}
            onValueChange={(value) => {
              scrollToHeading();
              onKeywordChange(value);
            }}
          />
          {sort && (
            <SortControl
              {...sort}
              onChange={(value) => {
                scrollToHeading();
                sort.onChange?.(value);
              }}
            />
          )}
        </div>
      )}
    >
      {children}
      {emptyMessage && (
        <p role="status" className="py-2 type-body text-muted-foreground">
          {emptyMessage}
        </p>
      )}
    </DetailBlock>
  );
}

export function CandidateList<Item extends { id: number }>({
  anchor,
  label,
  empty,
  items,
  searching,
  priced = false,
  renderItem,
}: {
  anchor: string;
  label: string;
  empty: string;
  items: readonly Item[];
  searching: boolean;
  priced?: boolean;
  renderItem: (item: Item) => ReactNode;
}) {
  const [expanded, setExpanded] = useReadingState("allCandidates", false, anchor);
  const firstExtra = useRef<HTMLLIElement>(null);
  if (!items.length) return <p className="py-2 type-body text-muted-foreground">{empty}</p>;
  const collapsible = !searching && items.length > relationPreviewCount;
  const visible = collapsible && !expanded ? items.slice(0, relationPreviewCount) : items;
  const id = `${anchor}-candidates`;

  return (
    <div className="grid min-w-0 gap-2">
      <ul id={id} aria-label={label} className={priced ? relationGrid.wide : relationGrid.compact}>
        {visible.map((item, index) => (
          <li
            key={item.id}
            ref={index === relationPreviewCount ? firstExtra : undefined}
            className="min-w-0"
          >
            {renderItem(item)}
          </li>
        ))}
      </ul>
      {collapsible && (
        <div className="justify-self-center">
          <ExpandButton
            label={label}
            contentId={id}
            expanded={expanded}
            remaining={items.length - relationPreviewCount}
            onClick={(event) => {
              const button = event.currentTarget;
              const keyboard = event.detail === 0;
              setExpanded(!expanded);
              requestAnimationFrame(() => {
                if (expanded) button.scrollIntoView({ block: "nearest" });
                else if (keyboard)
                  firstExtra.current?.querySelector<HTMLElement>("a, button")?.focus();
              });
            }}
          />
        </div>
      )}
    </div>
  );
}
