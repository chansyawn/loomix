import type { ReactNode } from "react";
import { cn } from "@/ui/lib/utils";
import styles from "@/features/wiki-pages/anchor.module.css";

export type GuideBlockContent = {
  heading?: string;
  body: ReactNode;
  example?: ReactNode;
};

export type LocalGuide = {
  title: string;
  sections: readonly GuideBlockContent[];
};

export function GuideContent({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-184 divide-y divide-dashed pb-1 wrap-anywhere hyphens-auto">
      {children}
    </div>
  );
}

export function GuideBlock({
  heading,
  body,
  example,
  media,
  highlighted,
  children,
  page,
}: GuideBlockContent & {
  media?: ReactNode;
  highlighted?: boolean;
  children?: ReactNode;
  page?: number;
}) {
  return (
    <section
      data-guide-section={page ?? ""}
      className={cn(
        "flex min-w-0 flex-col gap-2 py-4 first:pt-0 last:pb-0",
        highlighted && styles.anchorHighlight,
      )}
    >
      {heading && <h3 className="type-title">{heading}</h3>}
      {media}
      <div className="type-reading">{body}</div>
      {example && <div className="min-w-0 card-surface p-3 type-body">{example}</div>}
      {children}
    </section>
  );
}
