import { m } from "@/paraglide/messages.js";
import { ChevronDownIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/ui/components/button";

export type DetailSection = {
  id: string;
  title: string;
  headingId?: string;
  count?: number;
} & (
  | { content: ReactNode; previewGrid?: never }
  | { content?: never; previewGrid: { items: readonly ReactNode[]; rows: number } }
);

export function DetailChapter({
  id,
  title,
  headingId = `${id}-heading`,
  count,
  content,
  previewGrid,
}: DetailSection) {
  const [expanded, setExpanded] = useState(false);
  const [columns, setColumns] = useState(1);
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  const hasGrid = previewGrid !== undefined;
  const visibleCount = (previewGrid?.rows ?? 0) * columns;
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
  const toggleButton = previewGrid && previewGrid.items.length > visibleCount && (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="justify-self-start"
      aria-label={`${toggleLabel}${title}`}
      aria-expanded={expanded}
      aria-controls={contentId}
      onClick={() => {
        const section = sectionRef.current;
        const heading = headingRef.current;
        if (
          expanded &&
          section &&
          heading &&
          section.getBoundingClientRect().top < heading.getBoundingClientRect().top
        )
          section.scrollIntoView({ block: "start" });
        setExpanded(!expanded);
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
      className="grid min-w-0 gap-4"
    >
      <div
        ref={headingRef}
        className="sticky top-0 z-10 -mx-px flex items-center justify-between gap-2 border-b bg-background px-px py-2"
      >
        <h2
          id={headingId}
          className="flex min-w-0 items-baseline gap-2 text-lg font-semibold wrap-anywhere"
        >
          {title}
          {count !== undefined && (
            <span className="text-sm font-normal text-muted-foreground tabular-nums">{count}</span>
          )}
        </h2>
        {toggleButton}
      </div>
      <div
        id={contentId}
        className="min-w-0 [--detail-anchor-offset:var(--detail-heading-height,0px)]"
      >
        {previewGrid ? (
          <ul
            ref={gridRef}
            className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-2"
          >
            {expanded ? previewGrid.items : previewGrid.items.slice(0, visibleCount)}
          </ul>
        ) : (
          content
        )}
      </div>
      {toggleButton}
    </section>
  );
}
