import type { ReactNode } from "react";
import { DetailFields, type DetailFieldGroup } from "./detail-fields";
import { overviewLayout, titleLayout } from "./layout";

export type DetailOverviewProps = {
  title: string;
  titleId?: string;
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
  description,
  fieldGroups,
  heading: Heading = "h1",
}: DetailOverviewProps & { heading?: "h1" | "h3" }) {
  return (
    <section
      id={overviewId}
      data-detail-section={overviewId}
      aria-labelledby={titleId}
      className={overviewLayout}
    >
      <div className={titleLayout}>
        <Heading id={titleId} className="flex min-w-0 items-center gap-2 type-page">
          {titleLeading}
          <span className="min-w-0">{title}</span>
        </Heading>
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
