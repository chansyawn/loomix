import { RelationGrid } from "./relation-grid";
import { m } from "@/paraglide/messages.js";
import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { GuideTarget } from "@/features/handbook/guide-pages";
import { HandbookPopover } from "@/features/handbook/handbook-popover";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { DetailFrame, type ImageAspect } from "./layout";
import styles from "./layout.module.css";
import { DetailChapter, type DetailSection } from "./chapter";
import { DetailNavLinks, DetailNavMenu } from "./detail-nav-group";
import { DetailSectionRevisit, useDetailToc, type DetailTocEntry } from "./use-detail-toc";
import { DetailOverview, type DetailOverviewProps } from "./overview";

export type { DetailField } from "./detail-fields";

export type { DetailSection } from "./chapter";

export type DetailPageProps = DetailOverviewProps & {
  guides?: readonly GuideTarget[];
  image: ReactNode;
  imageAspect?: ImageAspect;
  sections: readonly DetailSection[];
};

export function DetailPage({
  image,
  imageAspect,
  guides,
  overviewId = "detail-overview",
  sections,
  ...overview
}: DetailPageProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const { toc, revisitSection } = useDetailToc({
    targets: sections.length
      ? [
          { id: overviewId, title: m.overview() },
          ...sections.map(({ id, title, count, relations }) => ({
            id,
            title,
            count: count ?? relations?.length,
          })),
        ]
      : [],
    contentRef,
  });

  return (
    <DetailSectionRevisit value={revisitSection}>
      {guides && <HandbookPopover header pages={guides} />}
      <DetailFrame
        image={image}
        imageAspect={imageAspect}
        contentRef={contentRef}
        navigation={sections.length > 1 && <DetailNavigationPanel toc={toc} />}
      >
        <DetailOverview {...overview} overviewId={overviewId} />
        {sections.map((section) => (
          <DetailPageSection key={section.id} section={section} />
        ))}
      </DetailFrame>
    </DetailSectionRevisit>
  );
}

function DetailPageSection({ section }: { section: DetailSection }) {
  if (section.relations) return <RelationGrid {...section} />;
  if ("renderChapter" in section) {
    const { renderChapter, ...heading } = section;
    return renderChapter(heading);
  }
  return <DetailChapter {...section}>{section.content}</DetailChapter>;
}

function DetailNavigationPanel({ toc }: { toc: DetailTocEntry[] }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const headerActions = useContext(HeaderActionsContext);
  const [compact, setCompact] = useState(false);
  const current = toc.find((entry) => entry.current)?.id;

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || compact || panel.scrollHeight <= panel.clientHeight) return;
    const link = panel.querySelector<HTMLElement>("[aria-current='location']");
    if (!link || panel.matches(":focus-within")) return;
    const offset = link.offsetTop;
    if (offset < panel.scrollTop) panel.scrollTop = offset;
    else if (offset + link.offsetHeight > panel.scrollTop + panel.clientHeight)
      panel.scrollTop = offset + link.offsetHeight - panel.clientHeight;
  }, [compact, current]);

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
    <div
      ref={panelRef}
      data-detail-navigation=""
      className={`${styles.navigation} sticky top-3 mx-auto max-h-[min(70svh,32rem)] w-full min-w-0 shrink-0 flex-col gap-1 overflow-y-auto p-1`}
    >
      {compact && headerActions ? (
        createPortal(<DetailNavMenu toc={toc} />, headerActions)
      ) : (
        <DetailNavLinks toc={toc} />
      )}
    </div>
  );
}
