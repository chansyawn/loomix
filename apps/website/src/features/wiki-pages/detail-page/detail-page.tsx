import { RelationGrid } from "./relation-grid";
import { m } from "@/paraglide/messages.js";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { prepareNameSearch } from "@/features/name-search/matcher";
import { createPortal } from "react-dom";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import {
  DetailFrame,
  navigationLayout,
  overviewLayout,
  titleLayout,
  type ImageAspect,
} from "./layout";
import { DetailChapter, type DetailSection } from "./chapter";
import { DetailNavLinks, DetailNavMenu } from "./detail-nav-group";
import { DetailSectionRevisit, useDetailToc, type DetailTocEntry } from "./use-detail-toc";
import { DetailFields, type DetailFieldGroup } from "./detail-fields";

export type { DetailField } from "./detail-fields";

export type { DetailSection } from "./chapter";

export type DetailPageProps = {
  image: ReactNode;
  imageAspect?: ImageAspect;
  title: string;
  titleId?: string;
  titleLeading?: ReactNode;
  titleActions?: ReactNode;
  titleMetadata?: ReactNode;
  description?: ReactNode;
  fieldGroups: readonly DetailFieldGroup[];
  overviewId?: string;
  sections: readonly DetailSection[];
};

export function DetailPage({
  image,
  imageAspect,
  title,
  titleId,
  titleLeading,
  titleActions,
  titleMetadata,
  description,
  fieldGroups,
  overviewId = "detail-overview",
  sections,
}: DetailPageProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void prepareNameSearch();
  }, []);
  const { toc, revisitSection } = useDetailToc({
    targets: sections.length ? [{ id: overviewId, title: m.overview() }, ...sections] : [],
    contentRef,
  });

  return (
    <DetailSectionRevisit value={revisitSection}>
      <DetailFrame
        image={image}
        imageAspect={imageAspect}
        contentRef={contentRef}
        navigation={toc.length > 0 && <DetailNavigationPanel toc={toc} />}
      >
        <section
          id={overviewId}
          data-detail-section={overviewId}
          aria-labelledby={titleId}
          className={overviewLayout}
        >
          <div className={titleLayout}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h1
                id={titleId}
                className="flex min-w-0 items-center gap-2 text-2xl/tight font-semibold tracking-tight @min-[30rem]/detail-page:text-3xl @min-[48rem]/detail-page:text-4xl"
              >
                {titleLeading}
                <span className="min-w-0 wrap-anywhere">{title}</span>
              </h1>
              {titleActions}
            </div>
            {titleMetadata}
          </div>
          {description && <div>{description}</div>}
          <DetailFields groups={fieldGroups} />
        </section>
        {sections.map((section) =>
          section.relations ? (
            <RelationGrid key={section.id} {...section} />
          ) : (
            <DetailChapter key={section.id} {...section}>
              {section.content}
            </DetailChapter>
          ),
        )}
      </DetailFrame>
    </DetailSectionRevisit>
  );
}

function DetailNavigationPanel({ toc }: { toc: DetailTocEntry[] }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const headerActions = useContext(HeaderActionsContext);
  const [compact, setCompact] = useState(false);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const measure = () => setCompact(getComputedStyle(panel).display === "none");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={panelRef} className={navigationLayout}>
      {compact && headerActions ? (
        createPortal(<DetailNavMenu toc={toc} />, headerActions)
      ) : (
        <DetailNavLinks toc={toc} />
      )}
    </div>
  );
}
