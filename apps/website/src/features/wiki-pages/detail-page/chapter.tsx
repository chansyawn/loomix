import type { ReactNode } from "react";
import { DetailBlock } from "./detail-block";

type RelationGridEntry = {
  key: number;
  name: string;
  aliases?: readonly string[];
  group?: { id: number; label: string | null } | null;
  content: ReactNode;
};

export type DetailSection = {
  id: string;
  title: string;
} & (
  | { content: ReactNode; count?: number; relations?: never }
  | {
      content?: never;
      count?: never;
      relations: readonly RelationGridEntry[];
      hint?: string;
      layout?: "standard" | "members" | "uses" | "wideUses";
    }
);

export function DetailChapter({
  id,
  title,
  count,
  actions,
  children,
}: {
  id: string;
  title: string;
  count?: ReactNode;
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
          <h2 id={headingId} className="min-w-0 flex-1 type-section wrap-anywhere">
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
        }
        actions={actions && ((scrollToHeading) => actions(scrollToHeading, contentId))}
      >
        {children}
      </DetailBlock>
    </section>
  );
}
