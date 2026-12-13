import { m } from "@/paraglide/messages.js";
import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HeaderActionsContext } from "@/features/wiki-pages/header-actions";
import { findWikiScroll } from "@/features/wiki-pages/wiki-scroll";
import {
  DetailFrame,
  navigationLayout,
  overviewLayout,
  titleLayout,
  type ImageAspect,
} from "./layout";
import { DetailChapter, type DetailSection } from "./detail-headings";
import { DetailNavGroup, DetailNavMenu, type DetailNavigation } from "./detail-nav-group";
import { DetailSectionRevisit, useDetailToc } from "./use-detail-toc";
import { DetailFields, type DetailFieldGroup } from "./detail-fields";

export type { DetailField } from "./detail-fields";

export type { DetailSection } from "./detail-headings";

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
  relatedNavigation?: DetailNavigation;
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
  relatedNavigation,
}: DetailPageProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const { toc, revisitSection } = useDetailToc({
    targets: sections.length ? [{ id: overviewId, title: m.overview() }, ...sections] : [],
    contentRef,
  });
  const groups = [toc, relatedNavigation].filter((group) => group !== undefined);

  return (
    <DetailSectionRevisit value={revisitSection}>
      <DetailFrame
        image={image}
        imageAspect={imageAspect}
        contentRef={contentRef}
        navigation={groups.length > 0 && <DetailNavigationPanel groups={groups} />}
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
        {sections.map((section) => (
          <DetailChapter key={section.id} {...section} />
        ))}
      </DetailFrame>
    </DetailSectionRevisit>
  );
}

function DetailNavigationPanel({ groups }: { groups: readonly DetailNavigation[] }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const headerActions = useContext(HeaderActionsContext);
  const [compact, setCompact] = useState(false);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const scrollport = findWikiScroll(panel);
    if (!panel || !scrollport) return;
    const measure = () => {
      setCompact(getComputedStyle(panel).display === "none");
      panel.style.setProperty("--detail-scrollport-height", `${scrollport.clientHeight}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(scrollport);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={panelRef} className={navigationLayout}>
      {compact && headerActions
        ? createPortal(<DetailNavMenu groups={groups} />, headerActions)
        : groups.map((group) => <DetailNavGroup key={group.title} {...group} />)}
    </div>
  );
}
