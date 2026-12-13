import { m } from "@/paraglide/messages.js";
import { ChevronDownIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { filterRelations, relationSearchThreshold } from "@/features/entry-relations/model";
import {
  GameplayRelationItem,
  type RelationGridEntry,
} from "@/features/entry-relations/gameplay-relation-item";
import { useReadingState } from "./reading-state";

export type DetailSection = {
  id: string;
  title: string;
  headingId?: string;
} & (
  | { content: ReactNode; count?: number; relations?: never }
  | { content?: never; count?: never; relations: readonly RelationGridEntry[] }
);

export function DetailChapter({
  id,
  title,
  headingId = `${id}-heading`,
  count: contentCount,
  content,
  relations,
}: DetailSection) {
  const [{ expanded, keyword }, setGrid] = useReadingState(
    "grid",
    { expanded: false, keyword: "" },
    id,
  );
  const [columns, setColumns] = useState(1);
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  const hasGrid = relations !== undefined;
  const visibleCount = 4 * columns;
  const items = relations ?? [];
  const count = relations?.length ?? contentCount;
  const searchable = items.length >= relationSearchThreshold;
  const search = searchable ? keyword.trim() : "";
  const filtered = filterRelations(items, search, (item) => item.name);
  const visible = search || expanded ? filtered : items.slice(0, visibleCount);
  const contentId = `${id}-content`;
  const toggleLabel = expanded ? m.collapse() : m.expand();
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const heading = headingRef.current;
    if (!section || !heading) return;
    const measure = () =>
      section.style.setProperty("--detail-heading-height", `${heading.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(heading);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => setColumns(getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [hasGrid]);
  function scrollToHeading() {
    const section = sectionRef.current;
    const heading = headingRef.current;
    if (
      section &&
      heading &&
      section.getBoundingClientRect().top < heading.getBoundingClientRect().top
    )
      section.scrollIntoView({ block: "start" });
  }
  const toggleButton = !search && items.length > visibleCount && (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="justify-self-start"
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
  );
  return (
    <section
      ref={sectionRef}
      id={id}
      data-detail-section={id}
      aria-labelledby={headingId}
      className="@container grid min-w-0 gap-4"
    >
      <div
        ref={headingRef}
        className="sticky top-0 z-10 -mx-px flex flex-wrap items-center gap-2 border-b bg-background px-px py-2"
      >
        <h2
          id={headingId}
          className="flex min-w-0 flex-1 items-baseline gap-2 text-lg font-semibold wrap-anywhere"
        >
          {title}
          {count !== undefined && (
            <span
              aria-live="polite"
              className="shrink-0 text-sm font-normal whitespace-nowrap text-muted-foreground tabular-nums"
            >
              {search && `${filtered.length} / `}
              {count}
            </span>
          )}
        </h2>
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
        {toggleButton}
      </div>
      <div
        id={contentId}
        className="min-w-0 [--detail-anchor-offset:var(--detail-heading-height,0px)]"
      >
        {relations ? (
          <div className="grid min-w-0 gap-3">
            <ul
              ref={gridRef}
              className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-2"
            >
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
        ) : (
          content
        )}
      </div>
      {toggleButton}
    </section>
  );
}
