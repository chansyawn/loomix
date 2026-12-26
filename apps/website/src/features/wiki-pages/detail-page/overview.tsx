import type { ReactNode } from "react";
import type { GuideTarget } from "@/features/handbook/guide-pages";
import { GuideLinks } from "@/features/handbook/guide-links";
import { DetailFields, type DetailFieldGroup } from "./detail-fields";
import styles from "./layout.module.css";

export type DetailOverviewProps = {
  title: string;
  titleId?: string;
  guides?: readonly GuideTarget[];
  titleLeading?: ReactNode;
  titleMetadata?: ReactNode;
  description?: ReactNode;
  fieldGroups: readonly DetailFieldGroup[];
  overviewId?: string;
};

export function DetailOverview({
  title,
  overviewId = "detail-overview",
  titleId = `${overviewId}-heading`,
  titleLeading,
  titleMetadata,
  guides,
  description,
  fieldGroups,
  heading: Heading = "h1",
}: DetailOverviewProps & { heading?: "h1" | "h3" }) {
  return (
    <section
      id={overviewId}
      data-detail-section={overviewId}
      aria-labelledby={titleId}
      className={styles.overview}
    >
      <div className={styles.title}>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Heading id={titleId} className="flex min-w-0 items-center gap-2 type-page">
            {titleLeading}
            <span className="min-w-0">{title}</span>
          </Heading>
          {guides && <GuideLinks pages={guides} />}
        </div>
        {titleMetadata}
      </div>
      {description && (
        <div className="type-reading wrap-anywhere whitespace-pre-line text-muted-foreground">
          {description}
        </div>
      )}
      <DetailFields groups={fieldGroups} />
    </section>
  );
}
