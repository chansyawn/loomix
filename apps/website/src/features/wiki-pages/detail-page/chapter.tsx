import { Link, type LinkComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { DetailBlock } from "./detail-block";

type RelationGridEntry = {
  key: number;
  name: string;
  aliases?: readonly string[];
  group?: { id: number; label: string | null } | null;
  content: ReactNode;
};

export type DetailHeading = {
  id: string;
  title: string;
};

type ChapterLink = { label: string; destination: LinkComponentProps<"a"> };

export type DetailSection = DetailHeading &
  (
    | { content: ReactNode; count?: number; link?: ChapterLink; relations?: never }
    | { renderChapter: (heading: DetailHeading) => ReactNode; count?: never; relations?: never }
    | {
        content?: never;
        count?: never;
        relations: readonly RelationGridEntry[];
        hint?: ReactNode;
        footer?: ReactNode;
        layout?: "standard" | "members" | "uses" | "wideUses";
      }
  );

export function DetailChapter({
  id,
  title,
  count,
  link,
  hint,
  actions,
  children,
}: DetailHeading & {
  count?: ReactNode;
  link?: ChapterLink;
  hint?: ReactNode;
  actions?: (scrollToHeading: () => void, contentId: string) => ReactNode;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  const contentId = `${id}-content`;
  return (
    <section id={id} data-detail-section={id} aria-labelledby={headingId} className="min-w-0">
      <DetailBlock
        contentId={contentId}
        heading={
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
            <h2 id={headingId} className="min-w-0 type-section wrap-anywhere">
              <span className="journal-marker">{title}</span>
              {count !== undefined && (
                <span
                  aria-live="polite"
                  className="ms-2 inline-block type-body whitespace-nowrap text-muted-foreground tabular-nums"
                >
                  {count}
                </span>
              )}
            </h2>
            {hint}
            {link && (
              <Link
                {...link.destination}
                className="ms-auto inline-flex min-h-8 max-w-full items-center inline-link type-body wrap-anywhere"
              >
                {link.label}
              </Link>
            )}
          </div>
        }
        actions={actions && ((scrollToHeading) => actions(scrollToHeading, contentId))}
      >
        {children}
      </DetailBlock>
    </section>
  );
}
