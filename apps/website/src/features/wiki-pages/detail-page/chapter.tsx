import type { LinkComponentProps } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import type { ReactNode } from "react";
import { HintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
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
    | {
        content: ReactNode;
        count?: number;
        link?: ChapterLink;
        hint?: string;
        relations?: never;
      }
    | { renderChapter: (heading: DetailHeading) => ReactNode; count?: never; relations?: never }
    | {
        content?: never;
        count?: never;
        relations: readonly RelationGridEntry[];
        hint?: string;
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
  hint?: string;
  actions?: (scrollToHeading: () => void, contentId: string) => ReactNode;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  const contentId = `${id}-content`;
  const heading = <span className="journal-marker">{title}</span>;
  return (
    <section id={id} data-detail-section={id} aria-labelledby={headingId} className="min-w-0">
      <DetailBlock
        contentId={contentId}
        heading={
          <div className={cn("flex min-w-0 flex-1 items-center gap-x-2", link && "flex-wrap")}>
            <h2
              id={headingId}
              tabIndex={-1}
              data-anchor-highlight=""
              className="min-w-0 type-section wrap-anywhere"
            >
              {hint ? (
                <HintTooltip label={title} content={hint}>
                  <span data-hint-label>{heading}</span>
                </HintTooltip>
              ) : (
                heading
              )}
              {count !== undefined && (
                <span
                  aria-live="polite"
                  className="ms-2 inline-block type-body whitespace-nowrap text-muted-foreground tabular-nums"
                >
                  {count}
                </span>
              )}
            </h2>
            {link && (
              <EntryLink {...link.destination} className="ms-auto chapter-link">
                {link.label}
                <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0" />
              </EntryLink>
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
