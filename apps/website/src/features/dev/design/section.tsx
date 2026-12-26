import { useContext, useRef } from "react";
import { createPortal } from "react-dom";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { DetailChapter, type DetailSection } from "@/features/wiki-pages/detail-page/chapter";
import { RelationGrid } from "@/features/wiki-pages/detail-page/relation-grid";
import { DetailNavMenu } from "@/features/wiki-pages/detail-page/detail-nav-group";
import {
  DetailSectionRevisit,
  useDetailToc,
} from "@/features/wiki-pages/detail-page/use-detail-toc";

export function DesignSections({
  sections,
  contentKey,
}: {
  sections: Exclude<DetailSection, { renderChapter: unknown }>[];
  contentKey?: string;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const header = useContext(HeaderActionsContext);
  const { toc, revisitSection } = useDetailToc({ targets: sections, contentRef, contentKey });
  return (
    <DetailSectionRevisit value={revisitSection}>
      {header && createPortal(<DetailNavMenu toc={toc} />, header)}
      <div ref={contentRef} className="flex min-w-0 flex-col gap-6">
        {sections.map((section) =>
          section.relations ? (
            <RelationGrid key={section.id} {...section} />
          ) : (
            <DetailChapter key={section.id} {...section}>
              <div className="flex min-w-0 flex-col gap-3">{section.content}</div>
            </DetailChapter>
          ),
        )}
      </div>
    </DetailSectionRevisit>
  );
}
