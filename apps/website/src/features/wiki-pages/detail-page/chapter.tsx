import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { RelationGridEntry } from "@/features/entry-relations/gameplay-relation-item";

export type DetailSection = {
  id: string;
  title: string;
  headingId?: string;
} & (
  | { content: ReactNode; count?: number; relations?: never }
  | { content?: never; count?: never; relations: readonly RelationGridEntry[]; hint?: string }
);

export function DetailChapter({
  id,
  title,
  headingId = `${id}-heading`,
  count,
  actions,
  children,
}: {
  id: string;
  title: string;
  headingId?: string;
  count?: ReactNode;
  actions?: (scrollToHeading: () => void, contentId: string) => ReactNode;
  children: ReactNode;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);

  const contentId = `${id}-content`;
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
          className="flex min-w-0 flex-1 items-baseline gap-2 font-heading text-lg font-semibold wrap-anywhere"
        >
          {title}
          {count !== undefined && (
            <span
              aria-live="polite"
              className="shrink-0 font-sans text-sm font-normal whitespace-nowrap text-muted-foreground tabular-nums"
            >
              {count}
            </span>
          )}
        </h2>

        {actions?.(scrollToHeading, contentId)}
      </div>
      <div
        id={contentId}
        className="min-w-0 [--detail-anchor-offset:var(--detail-heading-height,0px)]"
      >
        {children}
      </div>
    </section>
  );
}
