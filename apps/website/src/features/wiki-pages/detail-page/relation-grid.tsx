import { relationGrid } from "@/features/entry-relations/grid";
import { m } from "@/paraglide/messages.js";
import { ChevronDownIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { filterRelations, relationSearchThreshold } from "@/features/entry-relations/model";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { useReadingState } from "./reading-state";
import { DetailChapter, type DetailSection } from "./chapter";

export function RelationGrid({
  id,
  title,
  headingId,
  relations: items,
}: Extract<DetailSection, { relations: readonly unknown[] }>) {
  const [{ expanded, keyword }, setGrid] = useReadingState(
    "grid",
    { expanded: false, keyword: "" },
    id,
  );
  const [columns, setColumns] = useState(1);

  const gridRef = useRef<HTMLUListElement>(null);
  const visibleCount = 4 * columns;
  const searchable = items.length >= relationSearchThreshold;
  const search = searchable ? keyword.trim() : "";
  const filtered = filterRelations(items, search);
  const visible = search || expanded ? filtered : items.slice(0, visibleCount);

  const toggleLabel = expanded ? m.collapse() : m.expand();

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => setColumns(getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  return (
    <DetailChapter
      id={id}
      title={title}
      headingId={headingId}
      count={search ? `${filtered.length} / ${items.length}` : items.length}
      actions={(scrollToHeading, contentId) => (
        <>
          {searchable && (
            <SearchInput
              className="order-last w-full @xl:order-0 @xl:w-52"
              ariaLabel={`${m.search()} · ${title}`}
              placeholder={m.search()}
              value={keyword}
              onValueChange={(keyword) => {
                scrollToHeading();
                setGrid({ expanded, keyword });
              }}
            />
          )}

          {!search && items.length > visibleCount && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={`${toggleLabel}${title}`}
              aria-expanded={expanded}
              aria-controls={contentId}
              onClick={() => {
                if (expanded) scrollToHeading();
                setGrid({ expanded: !expanded, keyword: "" });
              }}
            >
              {toggleLabel}
              <ChevronDownIcon
                data-icon="inline-end"
                aria-hidden="true"
                className="group-aria-expanded/button:rotate-180"
              />
            </Button>
          )}
        </>
      )}
    >
      <div className="grid min-w-0 gap-3">
        <ul ref={gridRef} className={relationGrid.standard}>
          {visible.map(({ key, ...item }) => (
            <li key={key} className="min-w-0">
              <GameplayRelationItem {...item} />
            </li>
          ))}
        </ul>
        {!filtered.length && (
          <p className="text-sm text-muted-foreground">{m.list_no_matches({ title })}</p>
        )}
      </div>
    </DetailChapter>
  );
}
