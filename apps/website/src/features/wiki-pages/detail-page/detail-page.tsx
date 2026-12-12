import { m } from "@/paraglide/messages.js";
import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { HeaderActionsContext } from "@/features/wiki-pages/header-actions";
import { findWikiScroll } from "@/features/wiki-pages/wiki-scroll";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
import { DetailChapter, type DetailSection } from "./detail-headings";
import { DetailNavGroup, DetailNavMenu, type DetailNavigation } from "./detail-nav-group";
import { DetailSectionRevisit, useDetailToc } from "./use-detail-toc";
import { DetailFields, type DetailFieldGroup } from "./detail-fields";

export type { DetailField } from "./detail-fields";

export type { DetailSection } from "./detail-headings";

type ImageAspect = "aspect-square" | "aspect-video" | "aspect-2/1";
const overviewLayout = "@container/detail-fields flex min-w-0 flex-col gap-4";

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
          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h1
                id={titleId}
                className="flex min-w-0 items-center gap-3 text-3xl/tight font-semibold tracking-tight sm:text-4xl"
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

function DetailNavigationPanel({
  groups = [],
  children,
}: {
  groups?: readonly DetailNavigation[];
  children?: ReactNode;
}) {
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
    <div
      ref={panelRef}
      className="sticky top-4 hidden max-h-[calc(var(--detail-scrollport-height,100svh)-2rem)] min-w-0 shrink-0 flex-col gap-2 overflow-y-auto rounded-2xl bg-card p-2.5 @min-[48rem]/detail-page:flex"
    >
      {compact && headerActions && groups.length > 0
        ? createPortal(<DetailNavMenu groups={groups} />, headerActions)
        : (children ?? groups.map((group) => <DetailNavGroup key={group.title} {...group} />))}
    </div>
  );
}

function DetailFrame({
  image,
  imageAspect = "aspect-square",
  navigation,
  children,
  contentRef,
  loadingLabel,
}: {
  image: ReactNode;
  imageAspect?: ImageAspect;
  navigation: ReactNode;
  children: ReactNode;
  contentRef?: RefObject<HTMLDivElement | null>;
  loadingLabel?: string;
}) {
  return (
    <article
      aria-label={loadingLabel}
      aria-busy={loadingLabel ? true : undefined}
      className="@container/detail-page"
    >
      <div className="grid items-start gap-6 pb-10 @min-[48rem]/detail-page:grid-cols-[clamp(14rem,25%,18rem)_minmax(0,1fr)] @min-[48rem]/detail-page:gap-10 @min-[48rem]/detail-page:pt-6">
        <div className="contents @min-[48rem]/detail-page:flex @min-[48rem]/detail-page:flex-col @min-[48rem]/detail-page:self-stretch">
          <div
            className={cn(
              "mx-auto grid w-full max-w-72 items-center overflow-hidden rounded-3xl bg-muted/30 *:w-full @min-[48rem]/detail-page:mb-4",
              imageAspect,
            )}
          >
            {image}
          </div>
          {navigation}
        </div>
        <div
          ref={contentRef}
          className="@container/detail-content flex min-w-0 flex-col gap-7 sm:gap-8 **:[[id]]:scroll-mt-(--detail-anchor-offset,0px)"
        >
          {children}
        </div>
      </div>
    </article>
  );
}

export function DetailPageLoading({
  label,
  imageAspect,
  sectionTitle,
}: {
  label: string;
  imageAspect?: ImageAspect;
  sectionTitle?: string;
}) {
  return (
    <DetailFrame
      loadingLabel={label}
      imageAspect={imageAspect}
      image={<Skeleton className="size-full" />}
      navigation={
        sectionTitle && (
          <DetailNavigationPanel>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </DetailNavigationPanel>
        )
      }
    >
      <div aria-hidden="true" className={overviewLayout}>
        <div className="grid gap-1.5">
          <Skeleton className="h-9 w-2/3 sm:h-10" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="grid gap-1">
          <Skeleton className="h-5 w-16" />
          <div className="grid gap-x-5 gap-y-2 @min-[27rem]/detail-fields:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex min-h-8 items-center gap-2.5">
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-5 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>
      {sectionTitle && (
        <DetailChapter
          id="pending-chapter"
          title={sectionTitle}
          content={
            <div aria-hidden="true" className="grid gap-2 rounded-lg border p-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          }
        />
      )}
    </DetailFrame>
  );
}
